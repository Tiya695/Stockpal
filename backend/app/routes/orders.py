from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.deps import get_current_user, require_distributor, require_shop
from app.models import Order, OrderLine, Product, Shop, User
from app.schemas import (
    OrderCreateIn,
    OrderCreateOut,
    OrderLineOut,
    OrderOut,
    OrderPatchIn,
    OrderPatchOut,
)
from app.services.localization import get_product_name_hi

router = APIRouter(tags=["orders"])


@router.post("/orders", response_model=OrderCreateOut)
def create_order(
    body: OrderCreateIn,
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
):
    _, shop = shop_ctx
    request_id = body.request_id.strip()

    existing = (
        db.query(Order)
        .filter(Order.shop_id == shop.id, Order.request_id == request_id)
        .first()
    )
    if existing:
        return OrderCreateOut(order_id=existing.id)

    product_ids = [item.product_id for item in body.items]
    products = {
        p.id: p for p in db.query(Product).filter(Product.id.in_(product_ids)).all()
    }
    for item in body.items:
        if item.product_id not in products:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Unknown product_id: {item.product_id}",
            )

    distributor_id = shop.distributor_id
    if distributor_id is None:
        dist = (
            db.query(User)
            .filter(User.role == "distributor")
            .order_by(User.id.asc())
            .first()
        )
        distributor_id = dist.id if dist else None

    order = Order(
        shop_id=shop.id,
        distributor_id=distributor_id,
        request_id=request_id,
        status="pending",
    )
    for item in body.items:
        prod = products[item.product_id]
        order.lines.append(
            OrderLine(product_id=prod.id, qty=item.qty, unit=prod.unit)
        )

    db.add(order)
    try:
        db.commit()
        db.refresh(order)
        return OrderCreateOut(order_id=order.id)
    except IntegrityError:
        db.rollback()
        existing = (
            db.query(Order)
            .filter(Order.shop_id == shop.id, Order.request_id == request_id)
            .first()
        )
        if existing:
            return OrderCreateOut(order_id=existing.id)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not create order",
        )


@router.get("/orders", response_model=list[OrderOut])
def list_orders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Order)
        .options(
            joinedload(Order.shop),
            joinedload(Order.lines).joinedload(OrderLine.product),
        )
        .order_by(Order.created_at.desc(), Order.id.desc())
    )

    if current_user.role == "shop":
        shop = db.query(Shop).filter(Shop.user_id == current_user.id).first()
        if shop is None:
            return []
        orders = query.filter(Order.shop_id == shop.id).all()
    elif current_user.role == "distributor":
        orders = query.filter(Order.distributor_id == current_user.id).all()
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied",
        )

    result: list[OrderOut] = []
    for order in orders:
        result.append(
            OrderOut(
                id=order.id,
                request_id=order.request_id,
                shop_name=order.shop.name if order.shop else "",
                shop_phone=order.shop.phone if order.shop else "",
                status=order.status,
                note=order.note,
                created_at=order.created_at,
                items=[
                    OrderLineOut(
                        product_id=line.product_id,
                        name=line.product.name if line.product else "",
                        name_hi=(
                            get_product_name_hi(line.product.name, line.product.aliases)
                            if line.product
                            else ""
                        ),
                        qty=line.qty,
                        unit=line.unit,
                    )
                    for line in order.lines
                ],
            )
        )
    return result


@router.patch("/orders/{order_id}", response_model=OrderPatchOut)
def update_order_status(
    order_id: int,
    body: OrderPatchIn,
    distributor: User = Depends(require_distributor),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Order not found",
        )
    if order.distributor_id != distributor.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot modify another distributor's order",
        )

    order.status = body.status
    if body.note is not None:
        order.note = body.note.strip() or None
    db.add(order)
    db.commit()
    db.refresh(order)

    return OrderPatchOut(id=order.id, status=order.status, note=order.note)
