import { createContext, useContext, useState } from "react";

const LANG_KEY = "stockpal_lang";

const TRANSLATIONS = {
  en: {
    brandSub: "Smart Kirana Assistant",
    nav: {
      dashboard: "Dashboard",
      inventory: "Inventory",
      speak: "Speak",
      predict: "Predict",
      smartcash: "SmartCash",
      orders: "Orders",
      distributorOrders: "Orders & Demand",
      distributorUpload: "Invoices CSV",
      profile: "Profile",
      reviewDraft: "Review Order",
    },
    common: {
      refresh: "Refresh",
      loading: "Loading StockPal...",
      offline: "You are offline. Voice and ordering need an internet connection.",
      retry: "Retry",
      save: "Save",
      cancel: "Cancel",
      confirm: "Confirm",
      close: "Close",
      edit: "Edit",
      add: "Add",
      search: "Search products...",
      pleaseWait: "Please wait...",
      noHistory: "Needs history",
      english: "English",
      hindi: "हिंदी",
      unitCostMissing: "Price not added",
      backToDashboard: "Back to Dashboard",
    },
    status: {
      critical: "Critical",
      low_stock: "Low Stock",
      healthy: "Healthy",
      overstocked: "Overstocked",
      insufficient_data: "Needs History",
    },
    auth: {
      tagline: "Simple stock & voice ordering for kirana shops.",
      loginTitle: "Log in to your shop",
      loginSub: "Enter your 10-digit mobile number and password.",
      mobileLabel: "Mobile Number",
      mobilePlaceholder: "10-digit mobile number",
      passwordLabel: "Password",
      passwordPlaceholder: "Enter password",
      forgotLink: "Forgot password?",
      loginBtn: "Log in",
      signingIn: "Signing in...",
      demoTitle: "Quick Demo Accounts",
      demoShop: "Demo Shop",
      demoDist: "Demo Distributor",
      demoNew: "Try New Shop (Empty State)",
      newShopkeeper: "New shopkeeper?",
      createAccountLink: "Create an account",
      signupTitle: "Create shop account",
      signupSub: "Set up your kirana shop in less than a minute.",
      backToLogin: "Back to Log in",
      yourName: "Your Name",
      shopName: "Shop Name",
      mobile10: "10-Digit Mobile Number",
      password8: "Password (8+ characters)",
      minChars: "minimum characters",
      signupBtn: "Sign up",
      creatingAccount: "Creating account...",
      forgotTitle: "Reset password",
      forgotStep1: "Enter your registered 10-digit mobile number.",
      forgotStep2: "Enter the 6-digit code and pick a new password.",
      sendCode: "Send Reset Code",
      updatePassword: "Update Password",
      resetCode: "6-digit Reset Code",
      newPassword: "New Password",
      passwordUpdated: "Password updated! Returning to log in...",
    },
    dashboard: {
      greeting: "Namaste",
      subtitle: "Let's check your shop today.",
      totalProducts: "Tracked Products",
      inventoryValue: "Inventory Value",
      lowStockItems: "Low Stock",
      pendingOrders: "Pending Orders",
      notPriced: "Not priced",
      speakBtn: "Speak Order",
      inventoryBtn: "Check Stock",
      smartcashBtn: "Plan Budget",
      reviewBtn: "Review Draft",
      criticalTitle: "Items running low or critical",
      runningLowMsg: "is running low",
      onlyLeft: "Only",
      leftInStock: "left in stock.",
      viewPredict: "Check Forecast",
      addToOrder: "Order",
      inOrder: "Added",
      pendingTitle: "Recent Shop Orders",
      noPendingOrders: "No active orders right now.",
      viewAllOrders: "View All Orders",
      shopListTitle: "Your Shop Stock",
      filterAll: "All",
      emptyTitle: "Welcome to StockPal — Set up your real shop data",
      emptySub: "No dummy items or fake forecasts are created for new accounts. Add your opening stock to start.",
      step1Title: "1. Add Opening Stock & Prices",
      step1Desc: "Enter what you currently have in your shop and your real purchase price.",
      step2Title: "2. Log Sales or Upload Invoices",
      step2Desc: "Record daily sales or upload purchase bills to unlock stock forecasts.",
      step3Title: "3. Order Simply by Voice",
      step3Desc: "Speak Hindi, Hinglish, or regional names like Mahua and confirm before sending.",
      goInventory: "Open Inventory Setup",
      goSpeak: "Try Speak Order",
      available: "Available",
      daysLeft: "days left",
      holdStock: "Enough stock",
    },
    inventory: {
      title: "My Stock (Inventory)",
      subtitle: "Simple list of what is in your shop. Update quantities, record sales, or add new products.",
      addProductBtn: "+ Add / Update Stock",
      hideForm: "Hide Form",
      advancedToolsBtn: "Regional Discovery & CSV Upload",
      hideAdvanced: "Hide Extra Tools",
      checklistTitle: "Shop Setup Checklist",
      stepProfile: "1. Shop Profile",
      stepStock: "2. Opening Stock",
      stepPrices: "3. Real Prices Entered",
      stepHistory: "4. Sales / Invoices Logged",
      emptyTitle: "No inventory items recorded yet",
      emptySub: "Tap '+ Add / Update Stock' above to add your opening stock and real prices.",
      stockLabel: "Stock",
      priceMissing: "Add price",
      saleBtn: "Sale",
      restockBtn: "Restock",
      formTitle: "Add or Update Stock & Verified Prices",
      productField: "Product",
      currentStockField: "Current Stock",
      reorderField: "Low-Stock Alert Level (optional)",
      costField: "Wholesale Cost Price (₹)",
      sellField: "Selling Price (₹, optional)",
      leadField: "Delivery Days",
      supplierField: "Supplier / Distributor",
      saveStockBtn: "Save Stock & Prices",
      savingStock: "Saving...",
      discoverTitle: "Find or Add Regional Product",
      discoverSub: "Can't find a local item like Mahua? Search it, confirm details, and save it for voice ordering.",
      discoverPlaceholder: "Enter regional name (e.g. Mahua)",
      discoverBtn: "Discover",
      searching: "Searching...",
      confirmAddRegional: "Confirm & Add Product",
      addingRegional: "Adding...",
      csvTitle: "Upload Purchase Invoices (CSV)",
      csvSub: "Required columns: shop_phone,date,product,qty,unit",
      csvBtn: "Upload Shop Invoices",
      recentTitle: "Recent Stock Movements",
      noMovements: "No stock movements logged yet.",
      useDetails: "Use Details Below",
      shopInventoryTitle: "Your Shop Inventory",
      qtyPlaceholder: "1",
    },
    speak: {
      title: "Speak — Order by Voice",
      subtitle: "Press the buddy and speak naturally in Hindi, Hinglish, or English. Nothing is ordered until you confirm.",
      tapToSpeak: "Tap or Hold to Speak",
      listening: "Listening... Tap to Send",
      exampleHint: 'Try saying: "5 kilo chai ki patti" or "Mahua ke 5 kilo add karo"',
      orType: "Or type your order here (e.g. 2 packet chai ki patti bhejo)",
      sendBtn: "Send",
      quickTry: "Quick Phrases (Tap to test):",
      understoodTitle: "StockPal understood:",
      readyLabel: "Ready to order",
      checkLabel: "Please check",
      lookupBtn: "Lookup / Add",
      confirmBtn: "Confirm Order →",
      notInInvHeading: "is not in your inventory yet",
      notInInvSub: "Is this what you meant? Review Google / Web matches below and confirm to save:",
      possibleMatches: "Google & Web Search Matches",
      saveAliasFor: "Save as Alias for",
      prefillBtn: "Yes, use this match",
      confirmAndSaveCatalog: "Confirm & Save",
      checkingRefs: "Searching Google & web catalog references...",
      micBlocked: "Microphone permission blocked. You can still type your order below.",
      welcomeBot: 'Namaste! Tap to speak your order (for example: "5 kilo rice and 2 packet chai ki patti"). Nothing is sent until you confirm.',
      playReply: "Play spoken reply",
      autoResearchPrompt: "Wikipedia / Web research found this — is this what you were asking for? Tap to confirm:",
    },
    predict: {
      title: "Predict — Stock Planning Ahead",
      subtitle: "See which products may finish soon and how much you may need next.",
      days3: "3 Days",
      days7: "7 Days",
      days14: "14 Days",
      emptyTitle: "Not enough sales or invoice history yet",
      emptySub: "Record daily sales or upload past invoices in Inventory so StockPal can estimate future demand accurately.",
      goInventory: "Go to Inventory",
      mayRunOutIn: "may run out in",
      daysWord: "days",
      alreadyEmpty: "is out of stock right now.",
      needMorePrefix: "You may need",
      moreSuffix: "more in the next",
      sufficientStock: "Stock looks enough for the next",
      currentStock: "In Shop",
      neededForHorizon: "Expected Need",
      suggestedOrder: "Suggested Reorder",
      noDataYet: "Needs more sales or purchase history before predicting.",
      preliminaryBadge: "Early estimate (limited data)",
      sourceSales: "From recorded sales",
      sourcePurchase: "Estimated from purchase bills",
      sourceNone: "Waiting for history",
      stockoutRisk: "Shortage Risk",
      whyTitle: "Simple Explanation",
      advancedToggleShow: "Show technical forecast details",
      advancedToggleHide: "Hide technical forecast details",
      backtestHeading: "Model Backtest Comparison (Advanced)",
    },
    smartcash: {
      title: "SmartCash — Plan Within Budget",
      subtitle: "Enter how much cash you can spend today. StockPal picks the most urgent items first without crossing your budget.",
      budgetLabel: "Available Budget (₹)",
      optimiseBtn: "Plan My Purchase",
      optimising: "Planning...",
      scenEmergency: "Emergency",
      scenEmergencyDesc: "Only urgent items",
      scenBalanced: "Balanced",
      scenBalancedDesc: "Urgent + popular items",
      scenFull: "Full Restock",
      scenFullDesc: "All recommended items",
      approvedBudget: "Your Budget",
      totalCost: "Total Order Cost",
      remainingCash: "Money Remaining",
      estProfit: "Expected Profit",
      sellMissing: "Sell price not set",
      recommendedTitle: "Recommended Purchases",
      orderPlanBtn: "Confirm & Place Order",
      editDraftBtn: "Edit in Review",
      emptyPlanTitle: "No priced items need purchase inside this budget",
      emptyPlanSub: "Make sure your products have verified wholesale cost prices in Inventory, or try increasing your budget.",
      updatePricesBtn: "Add Prices in Inventory",
      excludedTitle: "Left out due to budget or missing price",
      confirmDialogTitle: "Confirm SmartCash Order",
      confirmDialogBtn: "Confirm & Send",
      orderSentPrefix: "Order #",
      orderSentSuffix: "sent to your distributor!",
      viewOrders: "View Orders",
      unitCostLabel: "Price",
      lineTotalLabel: "Cost",
      budgetWarning: "Total would exceed your entered budget. Change your budget above if needed.",
    },
    orders: {
      title: "My Orders",
      subtitle: "Track orders sent to your distributor.",
      all: "All",
      pending: "Pending",
      delivered: "Delivered",
      emptyTitle: "No orders yet",
      emptySub: "Use Speak or SmartCash to place your first order.",
      speakBtn: "Speak Order",
      orderPrefix: "Order #",
      distributorNote: "Distributor note",
      statusLabels: {
        pending: "Pending",
        accepted: "Accepted / On the way",
        query: "Action Needed / Alternative Suggested",
        delivered: "Delivered",
      },
      steps: {
        placed: "Placed",
        accepted: "Accepted",
        delivered: "Delivered",
      },
    },
    review: {
      title: "Review & Confirm Order",
      subtitle: "Check quantities and product names before sending to your distributor.",
      emptyTitle: "Your draft order is empty",
      emptySub: "Speak your order, pick suggested items on Dashboard, or add a product below.",
      addProduct: "Add Product",
      qty: "Qty",
      sendBtn: "Confirm & Send Order",
      sending: "Sending order...",
      sentTitle: "Order Sent!",
      sentSub: "Your distributor has received this order and can now accept or respond to it.",
      viewHistory: "View Order History",
      flagAlertPrefix: "Please check",
      chooseProduct: "Choose product",
      dialogTitle: "Send order to distributor?",
      dialogBtn: "Send Order",
    },
    profile: {
      title: "Shop & App Settings",
      role: "Account Type",
      roleShop: "Shopkeeper",
      roleDistributor: "Distributor",
      liveSynced: "Live & Synced",
      offline: "Offline",
      shopBusiness: "Shop / Business",
      languagePref: "App Language",
      installTitle: "Install StockPal on Phone",
      installSub: "Add StockPal to your home screen for quick one-tap access.",
      installBtn: "Install App",
      logoutBtn: "Log out",
      loggingOut: "Logging out...",
    },
  },
  hi: {
    brandSub: "किराना दुकान सहायक",
    nav: {
      dashboard: "डैशबोर्ड",
      inventory: "स्टॉक",
      speak: "बोलें",
      predict: "अनुमान",
      smartcash: "स्मार्टकैश",
      orders: "ऑर्डर",
      distributorOrders: "ऑर्डर व मांग",
      distributorUpload: "बिल CSV",
      profile: "प्रोफ़ाइल",
      reviewDraft: "ड्राफ्ट देखें",
    },
    common: {
      refresh: "ताज़ा करें",
      loading: "StockPal खुल रहा है...",
      offline: "इंटरनेट बंद है। बोलने और ऑर्डर भेजने के लिए इंटरनेट ज़रूरी है।",
      retry: "फिर कोशिश करें",
      save: "सेव करें",
      cancel: "रद्द करें",
      confirm: "पक्का करें",
      close: "बंद करें",
      edit: "बदलें",
      add: "जोड़ें",
      search: "सामान खोजें...",
      pleaseWait: "कृपया रुकें...",
      noHistory: "डेटा कम है",
      english: "English",
      hindi: "हिंदी",
      unitCostMissing: "कीमत दर्ज नहीं है",
      backToDashboard: "डैशबोर्ड पर जाएं",
    },
    status: {
      critical: "बहुत कम",
      low_stock: "कम स्टॉक",
      healthy: "पर्याप्त",
      overstocked: "ज़्यादा स्टॉक",
      insufficient_data: "डेटा चाहिए",
    },
    auth: {
      tagline: "किराना दुकानों के लिए आसान स्टॉक और आवाज़ से ऑर्डर।",
      loginTitle: "अपने खाते में लॉग इन करें",
      loginSub: "अपना १०-अंकों का मोबाइल नंबर और पासवर्ड डालें।",
      mobileLabel: "मोबाइल नंबर",
      mobilePlaceholder: "१०-अंकों का मोबाइल नंबर",
      passwordLabel: "पासवर्ड",
      passwordPlaceholder: "पासवर्ड डालें",
      forgotLink: "पासवर्ड भूल गए?",
      loginBtn: "लॉग इन करें",
      signingIn: "लॉग इन हो रहा है...",
      demoTitle: "डेमो खाते (जाँचने के लिए)",
      demoShop: "डेमो दुकान",
      demoDist: "डेमो डिस्ट्रीब्यूटर",
      demoNew: "नई दुकान (खाली खाता देखें)",
      newShopkeeper: "नए दुकानदार हैं?",
      createAccountLink: "नया खाता बनाएं",
      signupTitle: "नया दुकान खाता बनाएं",
      signupSub: "एक मिनट से कम समय में अपनी दुकान शुरू करें।",
      backToLogin: "लॉग इन पर वापस जाएं",
      yourName: "आपका नाम",
      shopName: "दुकान का नाम",
      mobile10: "१०-अंकों का मोबाइल नंबर",
      password8: "पासवर्ड (कम से कम ८ अक्षर)",
      minChars: "न्यूनतम अक्षर",
      signupBtn: "खाता बनाएं",
      creatingAccount: "खाता बन रहा है...",
      forgotTitle: "पासवर्ड रीसेट करें",
      forgotStep1: "अपना पंजीकृत १०-अंकों का मोबाइल नंबर डालें।",
      forgotStep2: "६-अंकों का कोड और नया पासवर्ड डालें।",
      sendCode: "रीसेट कोड भेजें",
      updatePassword: "पासवर्ड बदलें",
      resetCode: "६-अंकों का कोड",
      newPassword: "नया पासवर्ड",
      passwordUpdated: "पासवर्ड बदल गया! लॉग इन पेज पर जा रहे हैं...",
    },
    dashboard: {
      greeting: "नमस्ते",
      subtitle: "आइए आज अपनी दुकान का स्टॉक देखें।",
      totalProducts: "कुल सामान",
      inventoryValue: "स्टॉक की कीमत",
      lowStockItems: "कम स्टॉक",
      pendingOrders: "बाकी ऑर्डर",
      notPriced: "कीमत नहीं डली",
      speakBtn: "बोलकर ऑर्डर करें",
      inventoryBtn: "स्टॉक देखें",
      smartcashBtn: "बजट प्लान बनाएं",
      reviewBtn: "ऑर्डर जांचें",
      criticalTitle: "इन सामानों का स्टॉक कम है",
      runningLowMsg: "खत्म होने वाला है",
      onlyLeft: "सिर्फ़",
      leftInStock: "बाकी बचा है।",
      viewPredict: "अनुमान देखें",
      addToOrder: "ऑर्डर में जोड़ें",
      inOrder: "जुड़ा हुआ",
      pendingTitle: "ताज़ा ऑर्डर",
      noPendingOrders: "अभी कोई लंबित ऑर्डर नहीं है।",
      viewAllOrders: "सभी ऑर्डर देखें",
      shopListTitle: "दुकान का मौजूदा स्टॉक",
      filterAll: "सभी",
      emptyTitle: "StockPal में स्वागत है — अपनी दुकान का असली स्टॉक जोड़ें",
      emptySub: "नए खाते में कोई नकली सामान नहीं डाला जाता। शुरू करने के लिए अपना मौजूदा स्टॉक जोड़ें।",
      step1Title: "१. मौजूदा स्टॉक और कीमत जोड़ें",
      step1Desc: "दुकान में अभी कितना सामान है और थोक खरीद कीमत क्या है, यह डालें।",
      step2Title: "२. बिक्री लिखें या बिल अपलोड करें",
      step2Desc: "रोज़ की बिक्री लिखें या पुराने खरीद बिल अपलोड करें ताकि सही अनुमान मिले।",
      step3Title: "३. बोलकर आसानी से ऑर्डर करें",
      step3Desc: "हिंदी, हिंग्लिश या महुआ जैसे स्थानीय नाम बोलें और पुष्टि करके ऑर्डर भेजें।",
      goInventory: "स्टॉक सेटअप खोलें",
      goSpeak: "बोलकर ऑर्डर आज़माएं",
      available: "उपलब्ध",
      daysLeft: "दिन बाकी",
      holdStock: "स्टॉक ठीक है",
    },
    inventory: {
      title: "मेरा स्टॉक (इन्वेंटरी)",
      subtitle: "आपकी दुकान में उपलब्ध सामान की सरल सूची। मात्रा बदलें, बिक्री लिखें या नया सामान जोड़ें।",
      addProductBtn: "+ स्टॉक जोड़ें / बदलें",
      hideForm: "फॉर्म बंद करें",
      advancedToolsBtn: "स्थानीय सामान खोजें व बिल CSV",
      hideAdvanced: "अतिरिक्त विकल्प बंद करें",
      checklistTitle: "दुकान सेटअप स्थिति",
      stepProfile: "१. दुकान प्रोफ़ाइल",
      stepStock: "२. शुरुआती स्टॉक",
      stepPrices: "३. असली कीमत दर्ज",
      stepHistory: "४. बिक्री / बिल दर्ज",
      emptyTitle: "अभी कोई स्टॉक दर्ज नहीं है",
      emptySub: "अपना शुरुआती स्टॉक और कीमत जोड़ने के लिए ऊपर '+ स्टॉक जोड़ें / बदलें' दबाएं।",
      stockLabel: "स्टॉक",
      priceMissing: "कीमत डालें",
      saleBtn: "बिक्री",
      restockBtn: "आवक जोड़ें",
      formTitle: "स्टॉक और सत्यापित कीमत जोड़ें / अपडेट करें",
      productField: "सामान चुनें",
      currentStockField: "मौजूदा स्टॉक",
      reorderField: "कम स्टॉक चेतावनी सीमा (वैकल्पिक)",
      costField: "थोक खरीद कीमत (₹)",
      sellField: "बिक्री कीमत (₹, वैकल्पिक)",
      leadField: "डिलीवरी के दिन",
      supplierField: "सप्लायर / डिस्ट्रीब्यूटर",
      saveStockBtn: "स्टॉक और कीमत सेव करें",
      savingStock: "सेव हो रहा है...",
      discoverTitle: "स्थानीय / नया सामान खोजें या जोड़ें",
      discoverSub: "महुआ या गोंद जैसा कोई स्थानीय सामान सूची में नहीं है? Google और वेब पर खोजें, पुष्टि करें और जोड़ें।",
      discoverPlaceholder: "सामान का नाम लिखें (जैसे महुआ या गोंद)",
      discoverBtn: "खोजें",
      searching: "खोज रहे हैं...",
      confirmAddRegional: "पुष्टि करें और नया सामान जोड़ें",
      addingRegional: "जोड़ रहे हैं...",
      csvTitle: "खरीद बिल अपलोड करें (CSV)",
      csvSub: "ज़रूरी कॉलम: shop_phone,date,product,qty,unit",
      csvBtn: "बिल अपलोड करें",
      recentTitle: "हालिया स्टॉक लेन-देन",
      noMovements: "अभी कोई स्टॉक गतिविधि दर्ज नहीं है।",
      useDetails: "नीचे विवरण भरें",
      shopInventoryTitle: "आपकी दुकान का स्टॉक",
      qtyPlaceholder: "१",
    },
    speak: {
      title: "बोलें — आवाज़ से सामान मंगाएं",
      subtitle: "बटन दबाकर हिंदी, हिंग्लिश या अंग्रेज़ी में बोलें। आपकी पुष्टि के बिना ऑर्डर नहीं भेजा जाएगा।",
      tapToSpeak: "बोलने के लिए माइक दबाएं",
      listening: "सुन रहे हैं... भेजने के लिए दबाएं",
      exampleHint: 'उदाहरण: "५ किलो चाय की पत्ती" या "महुआ के ५ किलो जोड़ो"',
      orType: "या यहाँ लिखें (जैसे: २ पैकेट चाय की पत्ती भेजो)",
      sendBtn: "भेजें",
      quickTry: "जल्दी आज़माएं (टैप करें):",
      understoodTitle: "StockPal ने समझा:",
      readyLabel: "ऑर्डर के लिए तैयार",
      checkLabel: "कृपया जांचें",
      lookupBtn: "खोजें / जोड़ें",
      confirmBtn: "ऑर्डर कन्फर्म करें →",
      notInInvHeading: "अभी आपकी सूची में नहीं है",
      notInInvSub: "क्या आपका मतलब यही है? नीचे Google और वेब के सुझाव चुनें या नया सामान जोड़ें:",
      possibleMatches: "Google व वेब खोज परिणाम",
      saveAliasFor: "इसके नाम से जोड़ें:",
      prefillBtn: "हाँ, यही सामान चुनें",
      confirmAndSaveCatalog: "पुष्टि करें और सेव करें",
      checkingRefs: "Google व विश्वसनीय स्रोतों में खोज रहे हैं...",
      micBlocked: "माइक की अनुमति नहीं है। आप नीचे लिखकर ऑर्डर दे सकते हैं।",
      welcomeBot: 'नमस्ते! दबाकर अपना ऑर्डर बोलें (जैसे: "५ किलो चावल और २ पैकेट चाय की पत्ती")। आपकी पुष्टि के बाद ही ऑर्डर जाएगा।',
      playReply: "जवाब सुनें",
      autoResearchPrompt: "विकिपीडिया / वेब खोज में यह मिला — क्या आप यही पूछ रहे थे? पुष्टि करने के लिए चुनें:",
    },
    predict: {
      title: "अनुमान — आगे की तैयारी",
      subtitle: "जानें कि कौन-सा सामान जल्दी खत्म हो सकता है और आगे कितना मंगाना चाहिए।",
      days3: "३ दिन",
      days7: "७ दिन",
      days14: "१४ दिन",
      emptyTitle: "अनुमान के लिए अभी पर्याप्त बिक्री या बिल इतिहास नहीं है",
      emptySub: "सही अनुमान पाने के लिए इन्वेंटरी में रोज़ की बिक्री लिखें या पुराने खरीद बिल अपलोड करें।",
      goInventory: "इन्वेंटरी पर जाएं",
      mayRunOutIn: "लगभग इतने दिनों में खत्म हो सकता है:",
      daysWord: "दिन",
      alreadyEmpty: "अभी बिल्कुल खत्म है।",
      needMorePrefix: "आपको अगले",
      moreSuffix: "और मंगाने की ज़रूरत हो सकती है।",
      sufficientStock: "स्टॉक अगले दिनों के लिए पर्याप्त दिख रहा है:",
      currentStock: "दुकान में स्टॉक",
      neededForHorizon: "अनुमानित मांग",
      suggestedOrder: "मंगाने की सलाह",
      noDataYet: "अनुमान लगाने के लिए अभी थोड़ा और बिक्री/बिल डेटा चाहिए।",
      preliminaryBadge: "शुरुआती अनुमान (कम डेटा)",
      sourceSales: "दर्ज बिक्री के आधार पर",
      sourcePurchase: "खरीद बिल से अनुमानित",
      sourceNone: "डेटा की प्रतीक्षा",
      stockoutRisk: "खत्म होने का जोखिम",
      whyTitle: "सरल कारण",
      advancedToggleShow: "तकनीकी मॉडल विवरण देखें",
      advancedToggleHide: "तकनीकी विवरण छुपाएं",
      backtestHeading: "मॉडल तुलना (तकनीकी)",
    },
    smartcash: {
      title: "स्मार्टकैश — बजट के हिसाब से खरीदारी",
      subtitle: "बताएं कि आज खर्च करने के लिए आपके पास कितना पैसा है। StockPal बजट के अंदर सबसे ज़रूरी सामान चुनेगा।",
      budgetLabel: "उपलब्ध बजट (₹)",
      optimiseBtn: "खरीदारी प्लान बनाएं",
      optimising: "तैयार हो रहा है...",
      scenEmergency: "आपातकालीन",
      scenEmergencyDesc: "सिर्फ़ बहुत ज़रूरी सामान",
      scenBalanced: "संतुलित",
      scenBalancedDesc: "ज़रूरी + ज़्यादा बिकने वाला",
      scenFull: "पूरा स्टॉक",
      scenFullDesc: "सभी सुझाये गए सामान",
      approvedBudget: "आपका बजट",
      totalCost: "कुल खर्च",
      remainingCash: "बचा हुआ पैसा",
      estProfit: "अनुमानित मुनाफ़ा",
      sellMissing: "बिक्री कीमत नहीं डली",
      recommendedTitle: "मंगाने के लिए चुने गए सामान",
      orderPlanBtn: "ऑर्डर कन्फर्म करें और भेजें",
      editDraftBtn: "ड्राफ्ट में बदलें",
      emptyPlanTitle: "इस बजट में कीमत वाला कोई ज़रूरी सामान नहीं मिला",
      emptyPlanSub: "कृपया इन्वेंटरी में सामान की सही थोक कीमत दर्ज करें या ऊपर बजट बढ़ाएं।",
      updatePricesBtn: "इन्वेंटरी में कीमत डालें",
      excludedTitle: "बजट या कीमत न होने से छोड़े गए सामान",
      confirmDialogTitle: "स्मार्टकैश ऑर्डर कन्फर्म करें",
      confirmDialogBtn: "कन्फर्म करके भेजें",
      orderSentPrefix: "ऑर्डर #",
      orderSentSuffix: "आपके डिस्ट्रीब्यूटर को भेज दिया गया!",
      viewOrders: "ऑर्डर देखें",
      unitCostLabel: "कीमत",
      lineTotalLabel: "जोड़",
      budgetWarning: "कुल खर्च आपके बजट से ज़्यादा हो रहा है। कृपया ऊपर बजट बढ़ाएं या मात्रा घटाएं।",
    },
    orders: {
      title: "मेरे ऑर्डर",
      subtitle: "डिस्ट्रीब्यूटर को भेजे गए ऑर्डर की स्थिति देखें।",
      all: "सभी",
      pending: "लंबित",
      delivered: "डिलीवर हुए",
      emptyTitle: "अभी कोई ऑर्डर नहीं है",
      emptySub: "पहला ऑर्डर देने के लिए 'बोलें' या 'स्मार्टकैश' का उपयोग करें।",
      speakBtn: "बोलकर ऑर्डर करें",
      orderPrefix: "ऑर्डर #",
      distributorNote: "डिस्ट्रीब्यूटर का संदेश",
      statusLabels: {
        pending: "लंबित",
        accepted: "स्वीकृत / रास्ते में",
        query: "जाँच ज़रूरी / विकल्प सुझाया गया",
        delivered: "पहुँच गया",
      },
      steps: {
        placed: "भेजा गया",
        accepted: "स्वीकृत",
        delivered: "डिलीवर",
      },
    },
    review: {
      title: "ऑर्डर जांचें और कन्फर्म करें",
      subtitle: "डिस्ट्रीब्यूटर को भेजने से पहले सामान और मात्रा की जांच कर लें।",
      emptyTitle: "आपका ड्राफ्ट खाली है",
      emptySub: "आवाज़ से बोलें, डैशबोर्ड से चुनें या नीचे से सामान जोड़ें।",
      addProduct: "सामान जोड़ें",
      qty: "मात्रा",
      sendBtn: "ऑर्डर कन्फर्म करें और भेजें",
      sending: "ऑर्डर भेजा जा रहा है...",
      sentTitle: "ऑर्डर भेज दिया गया!",
      sentSub: "आपके डिस्ट्रीब्यूटर को ऑर्डर मिल गया है।",
      viewHistory: "ऑर्डर इतिहास देखें",
      flagAlertPrefix: "कृपया जांचें",
      chooseProduct: "सामान चुनें",
      dialogTitle: "क्या डिस्ट्रीब्यूटर को ऑर्डर भेजें?",
      dialogBtn: "ऑर्डर भेजें",
    },
    profile: {
      title: "दुकान और ऐप सेटिंग्स",
      role: "खाता प्रकार",
      roleShop: "दुकानदार",
      roleDistributor: "डिस्ट्रीब्यूटर",
      liveSynced: "लाइव और सिंक",
      offline: "ऑफ़लाइन",
      shopBusiness: "दुकान / व्यवसाय",
      languagePref: "ऐप की भाषा",
      installTitle: "फोन पर StockPal ऐप इंस्टॉल करें",
      installSub: "तुरंत खोलने के लिए अपने फोन की होम स्क्रीन पर जोड़ें।",
      installBtn: "ऐप इंस्टॉल करें",
      logoutBtn: "लॉग आउट",
      loggingOut: "लॉग आउट हो रहा है...",
    },
  },
};

const HI_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];

export function toHindiDigits(val) {
  return String(val ?? "").replace(/[0-9]/g, (d) => HI_DIGITS[Number(d)]);
}

export function fromHindiDigits(val) {
  return String(val ?? "").replace(/[०-९]/g, (d) => String(HI_DIGITS.indexOf(d)));
}

export function formatNum(val, lang = "en", options = undefined) {
  if (val === null || val === undefined || val === "") return "";
  const num = typeof val === "number" ? val : Number(fromHindiDigits(val));
  if (Number.isNaN(num)) {
    return lang === "hi" ? toHindiDigits(val) : String(val);
  }
  const formatted = num.toLocaleString("en-IN", options);
  return lang === "hi" ? toHindiDigits(formatted) : formatted;
}

export function formatCurrency(val, lang = "en", options = { maximumFractionDigits: 0 }) {
  return `₹${formatNum(val, lang, options)}`;
}

const UNIT_HI_MAP = {
  kg: "किलो",
  l: "लीटर",
  g: "ग्राम",
  packet: "पैकेट",
  bundle: "गड्डी",
  pcs: "पीस",
  bag: "बोरी",
  dozen: "दर्जन",
  box: "डिब्बा",
  bottle: "बोतल",
};

export function translateUnit(unit, lang = "en") {
  if (!unit) return "";
  const key = String(unit).trim().toLowerCase();
  return lang === "hi" ? UNIT_HI_MAP[key] || unit : unit;
}

const PRODUCT_HI_MAP = {
  rice: "चावल",
  wheat: "गेहूं",
  "wheat flour": "गेहूं का आटा",
  maida: "मैदा",
  suji: "सूजी",
  besan: "बेसन",
  poha: "पोहा",
  dalia: "दलिया",
  bajra: "बाजरा",
  jowar: "ज्वार",
  ragi: "रागी",
  maize: "मक्का",
  barley: "जौ",
  oats: "ओट्स",
  sabudana: "साबूदाना",
  "brown rice": "ब्राउन राइस",
  murmura: "मुरमुरा",
  sattu: "सत्तू",
  rajgira: "राजगीरा",
  kuttu: "कुट्टू",
  kangni: "कंगनी",
  quinoa: "क्विनोआ",
  makhana: "मखाना",
  "toor dal": "तूर दाल",
  "moong dal": "मूंग दाल",
  "masoor dal": "मसूर दाल",
  "chana dal": "चना दाल",
  "urad dal": "उड़द दाल",
  rajma: "राजमा",
  "kabuli chana": "काबुली चना",
  "kala chana": "काला चना",
  soyabean: "सोयाबीन",
  spinach: "पालक",
  "coriander leaves": "हरा धनिया",
  "fenugreek leaves": "मेथी",
  "mint leaves": "पुदीना",
  "mustard greens": "सरसों साग",
  bathua: "बथुआ",
  "amaranth leaves": "चौलाई साग",
  "curry leaves": "कड़ी पत्ता",
  cabbage: "पत्ता गोभी",
  cauliflower: "फूल गोभी",
  okra: "भिंडी",
  "green peas": "मटर",
  potato: "आलू",
  onion: "प्याज",
  tomato: "टमाटर",
  "green chilli": "हरी मिर्च",
  sugar: "चीनी",
  jaggery: "गुड़",
  oil: "तेल",
  ghee: "घी",
  salt: "नमक",
  tea: "चाय की पत्ती",
  milk: "दूध",
  biscuits: "बिस्कुट",
  soap: "साबुन",
  turmeric: "हल्दी",
  cumin: "जीरा",
  mahua: "महुआ",
};

const CATEGORY_HI_MAP = {
  grain: "अनाज",
  pulse: "दाल",
  green: "सब्ज़ी / साग",
  staple: "राशन",
  regional_produce: "स्थानीय उपज",
  regional: "स्थानीय",
  spice: "मसाला",
  dairy: "डेयरी",
  other: "अन्य",
};

export function translateProductName(name, lang = "en", aliases = [], backendNameHi = null) {
  if (!name) return "";
  if (lang !== "hi") return name;
  if (backendNameHi && /[\u0900-\u097F]/.test(String(backendNameHi))) {
    return backendNameHi;
  }
  const key = String(name).trim().toLowerCase();
  if (PRODUCT_HI_MAP[key]) return PRODUCT_HI_MAP[key];
  const devAlias = (aliases || []).find((a) => /[\u0900-\u097F]/.test(String(a)));
  return devAlias || backendNameHi || name;
}

export function matchesProductSearch(item, query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return true;
  const hiName = translateProductName(item?.name, "hi", item?.aliases, item?.name_hi).toLowerCase();
  const enName = String(item?.name || "").toLowerCase();
  const aliases = Array.isArray(item?.aliases) ? item.aliases.map((a) => String(a).toLowerCase()) : [];
  return enName.includes(q) || hiName.includes(q) || aliases.some((a) => a.includes(q));
}

export function translateCategory(cat, lang = "en") {
  if (!cat) return "";
  const key = String(cat).trim().toLowerCase();
  return lang === "hi" ? CATEGORY_HI_MAP[key] || cat : key.replace(/_/g, " ");
}

const LanguageContext = createContext({
  lang: "en",
  setLang: () => {},
  t: TRANSLATIONS.en,
});

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === "hi" ? "hi" : "en";
  });

  function setLang(next) {
    const valid = next === "hi" ? "hi" : "en";
    localStorage.setItem(LANG_KEY, valid);
    setLangState(valid);
  }

  return (
    <LanguageContext.Provider value={{ lang, setLang, t: TRANSLATIONS[lang] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function LanguageSelector({ compact = false }) {
  const { lang, setLang } = useLanguage();
  return (
    <div
      role="group"
      aria-label="Language selector"
      className="inline-flex items-center rounded-full border border-[#E5E3DC] bg-white/80 p-0.5"
    >
      <button
        type="button"
        onClick={() => setLang("en")}
        className={`rounded-full font-semibold transition ${
          compact ? "px-2.5 py-1 text-xs min-h-[32px]" : "px-3 py-1.5 text-xs min-h-[36px]"
        } ${
          lang === "en"
            ? "bg-[#B91C1C] text-white shadow-2xs"
            : "text-[#64748B] hover:text-[#B91C1C]"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang("hi")}
        className={`rounded-full font-semibold transition ${
          compact ? "px-2.5 py-1 text-xs min-h-[32px]" : "px-3 py-1.5 text-xs min-h-[36px]"
        } ${
          lang === "hi"
            ? "bg-[#B91C1C] text-white shadow-2xs"
            : "text-[#64748B] hover:text-[#B91C1C]"
        }`}
      >
        हिंदी
      </button>
    </div>
  );
}
