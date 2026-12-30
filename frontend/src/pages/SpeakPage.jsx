import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Mic,
  Plus,
  Search,
  Send,
  Square,
  Volume2,
} from "lucide-react";
import {
  addProductAlias,
  createProduct,
  discoverProduct,
  sendVoice,
} from "../api";
import ErrorBanner from "../components/ErrorBanner";
import { useLanguage } from "../i18n";

const QUICK_SENTENCES = [
  "10 kilo rice bhejo",
  "Mahua ke 5 kilo add karo",
  "5 kilo bajra aur 3 kilo moong dal",
  "2 gaddi palak aur 1 gaddi dhaniya",
];

const CATEGORIES = ["regional_produce", "grain", "pulse", "green", "staple", "spice", "dairy", "other"];
const UNITS = ["kg", "l", "packet", "bundle", "pcs", "bag", "dozen", "box"];

function buildSpokenReply(data) {
  if (!data?.items || data.items.length === 0) {
    return "Koi valid item nahi mila. Kripya dubara bolein ya type karein.";
  }
  const parts = data.items.map((item) => {
    const label = item.heard || "item";
    if (item.needs_check) return `${label} kripya check karein`;
    if (item.action === "remove") return `${label} hata diya`;
    return `${item.qty || ""} ${item.unit || ""} ${label} joda gaya`.trim();
  });
  return parts.join(". ");
}

function getSupportedMimeType() {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported?.(mime)) return mime;
  }
  return "";
}

export default function SpeakPage({ products, onApplyVoiceItems, onProductsChanged }) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      sender: "assistant",
      text: "",
      items: [],
    },
  ]);
  const [textInput, setTextInput] = useState("");
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [livePreview, setLivePreview] = useState("");
  const [micDenied, setMicDenied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [latestItems, setLatestItems] = useState([]);

  // Regional discovery modal state
  const [discoveringFor, setDiscoveringFor] = useState(null);
  const [discoveryRes, setDiscoveryRes] = useState(null);
  const [discoveryLoading, setDiscoveryLoading] = useState(false);
  const [regName, setRegName] = useState("");
  const [regCategory, setRegCategory] = useState("regional_produce");
  const [regUnit, setRegUnit] = useState("kg");
  const [regPrice, setRegPrice] = useState("");
  const [savingRegional, setSavingRegional] = useState(false);

  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const streamRef = useRef(null);
  const speechRecRef = useRef(null);
  const liveTranscriptRef = useRef("");
  const pressStartedAtRef = useRef(0);
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
      }
      try {
        speechRecRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  function resolveProductName(item) {
    if (!item.product_id) return item.heard || "Unknown item";
    const found = products.find((p) => p.id === item.product_id);
    return found ? found.name : item.heard;
  }

  function speakTextAloud(text) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "hi-IN";
    window.speechSynthesis.speak(utter);
  }

  async function handleVoiceResult(payload) {
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const res = await sendVoice(payload);
      const userText = payload.text || res.transcript || "(Voice recording)";
      const reply = buildSpokenReply(res);

      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, sender: "user", text: userText },
        { id: `a-${Date.now() + 1}`, sender: "assistant", text: reply, items: res.items || [] },
      ]);

      if (res.items && res.items.length > 0) {
        setLatestItems((prev) => [...prev, ...res.items]);
      }
    } catch (err) {
      setError(err?.message || "Could not process voice note.");
    } finally {
      setLoading(false);
    }
  }

  async function openDiscovery(msgId, itemIdx, item) {
    setDiscoveringFor({ msgId, itemIdx, item });
    setRegName(item.heard || "");
    setRegUnit(item.unit || "kg");
    setRegCategory("regional_produce");
    setRegPrice("");
    setDiscoveryLoading(true);
    setDiscoveryRes(null);
    try {
      const res = await discoverProduct(item.heard || "");
      setDiscoveryRes(res);
      if (res.candidates?.length > 0) {
        const top = res.candidates[0];
        if (top.suggested_category) setRegCategory(top.suggested_category);
        if (top.suggested_unit) setRegUnit(top.suggested_unit);
      }
    } catch (err) {
      setError(err?.message || "Lookup failed — you can still add the product manually.");
    } finally {
      setDiscoveryLoading(false);
    }
  }

  function applyResolvedProductToChat(resolvedProd) {
    if (!discoveringFor) return;
    const { msgId, itemIdx, item } = discoveringFor;
    const updatedItem = {
      ...item,
      product_id: resolvedProd.id,
      unit: item.unit || resolvedProd.unit,
      needs_check: !item.qty || Number(item.qty) <= 0,
      why: !item.qty || Number(item.qty) <= 0 ? "Quantity missing: please check" : null,
      clarification_question: null,
    };

    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? { ...m, items: m.items.map((it, idx) => (idx === itemIdx ? updatedItem : it)) }
          : m
      )
    );
    setLatestItems((prev) =>
      prev.map((it) =>
        it.product_id === null && it.heard === item.heard ? updatedItem : it
      )
    );
    setDiscoveringFor(null);
    setDiscoveryRes(null);
  }

  async function handleConfirmNewRegionalProduct(e) {
    e.preventDefault();
    if (!regName.trim() || !discoveringFor) return;
    setSavingRegional(true);
    setError("");
    try {
      const created = await createProduct({
        name: regName.trim(),
        category: regCategory,
        unit: regUnit,
        aliases: [discoveringFor.item.heard.toLowerCase(), regName.trim().toLowerCase()],
        cost_price: regPrice.trim() ? Number(regPrice) : null,
        opening_stock: 0,
      });
      if (onProductsChanged) {
        onProductsChanged([...products.filter((p) => p.id !== created.id), created]);
      }
      applyResolvedProductToChat(created);
      setNotice(`Saved "${created.name}" (${created.unit}) to your catalog for future voice orders.`);
    } catch (err) {
      setError(err?.message || "Failed to save new product.");
    } finally {
      setSavingRegional(false);
    }
  }

  async function handleConfirmExistingAlias(productId) {
    if (!discoveringFor) return;
    setSavingRegional(true);
    setError("");
    try {
      const updated = await addProductAlias(productId, discoveringFor.item.heard);
      if (onProductsChanged) {
        onProductsChanged(products.map((p) => (p.id === updated.id ? updated : p)));
      }
      applyResolvedProductToChat(updated);
      setNotice(`Saved alias "${discoveringFor.item.heard}" for ${updated.name}.`);
    } catch (err) {
      setError(err?.message || "Failed to save alias.");
    } finally {
      setSavingRegional(false);
    }
  }

  function startBrowserSpeechFallback() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;
    try {
      const rec = new SpeechRec();
      rec.lang = "hi-IN";
      rec.interimResults = true;
      rec.continuous = true;
      liveTranscriptRef.current = "";
      rec.onresult = (event) => {
        let txt = "";
        for (let i = 0; i < event.results.length; i++) {
          txt += event.results[i][0].transcript + " ";
        }
        const cleaned = txt.trim();
        liveTranscriptRef.current = cleaned;
        setLivePreview(cleaned);
      };
      rec.onerror = () => {};
      rec.start();
      speechRecRef.current = rec;
    } catch {
      // optional
    }
  }

  async function startRecording() {
    setError("");
    setMicDenied(false);
    setLivePreview("");
    liveTranscriptRef.current = "";

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMicDenied(true);
      setError(t.speak.micBlocked);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType = getSupportedMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        clearInterval(timerRef.current);
        setRecording(false);
        stream.getTracks().forEach((tr) => tr.stop());
        try {
          speechRecRef.current?.stop();
        } catch {
          // ignore
        }

        const chosenType = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: chosenType });
        const ext = chosenType.includes("mp4") ? "mp4" : chosenType.includes("ogg") ? "ogg" : "webm";
        const file = new File([blob], `voice-order.${ext}`, { type: chosenType });

        if (blob.size > 0) {
          try {
            setLoading(true);
            const res = await sendVoice({ file });
            const spokenUserText = res.transcript || liveTranscriptRef.current || "(Voice note)";
            const reply = buildSpokenReply(res);
            setMessages((prev) => [
              ...prev,
              { id: `u-${Date.now()}`, sender: "user", text: spokenUserText },
              { id: `a-${Date.now() + 1}`, sender: "assistant", text: reply, items: res.items || [] },
            ]);
            if (res.items && res.items.length > 0) {
              setLatestItems((prev) => [...prev, ...res.items]);
            }
            setLoading(false);
            return;
          } catch (uploadErr) {
            setLoading(false);
            const fallbackText = liveTranscriptRef.current.trim();
            if (fallbackText) {
              await handleVoiceResult({ text: fallbackText });
              return;
            }
            setError(uploadErr?.message || "Speech transcription failed. Please type below.");
          }
        }
      };

      recorderRef.current = recorder;
      recorder.start(250);
      startBrowserSpeechFallback();
      pressStartedAtRef.current = Date.now();
      setRecording(true);
      setSeconds(0);

      timerRef.current = setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= 30) {
            stopRecording();
            return 30;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setMicDenied(true);
      setError(t.speak.micBlocked);
    }
  }

  function stopRecording() {
    clearInterval(timerRef.current);
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.stop();
    } else {
      setRecording(false);
    }
  }

  function handleMicPointerDown() {
    if (recording) {
      stopRecording();
      return;
    }
    startRecording();
  }

  function handleMicPointerUp() {
    if (!recording) return;
    if (Date.now() - pressStartedAtRef.current >= 350) {
      stopRecording();
    }
  }

  async function handleTextSubmit(e) {
    e.preventDefault();
    const cleaned = textInput.trim();
    if (!cleaned || loading) return;
    setTextInput("");
    await handleVoiceResult({ text: cleaned });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1F2922] sm:text-3xl">{t.speak.title}</h1>
          <p className="mt-0.5 text-base text-[#5A685D]">{t.speak.subtitle}</p>
        </div>
        {latestItems.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onApplyVoiceItems(latestItems);
              navigate("/review");
            }}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#1E4D2B] px-6 text-base font-bold text-white hover:bg-[#163B20]"
          >
            <span>{t.speak.confirmBtn} ({latestItems.length})</span>
            <ArrowRight className="h-5 w-5" />
          </button>
        )}
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />
      {notice && (
        <div role="status" className="rounded-2xl border border-[#DCE3D5] bg-[#E5EFE3] px-4 py-3 text-sm font-bold text-[#1E4D2B]">
          {notice}
        </div>
      )}

      {/* Regional Discovery & Confirmation Panel */}
      {discoveringFor && (
        <section className="stockpal-surface rounded-2xl border-2 border-amber-300 p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-[#1F2922]">
                &ldquo;{discoveringFor.item.heard}&rdquo; {t.speak.notInInvHeading}
              </h2>
              <p className="text-sm text-[#5A685D]">{t.speak.notInInvSub}</p>
            </div>
            <button
              type="button"
              onClick={() => setDiscoveringFor(null)}
              className="rounded-xl border border-[#DCE3D5] px-3 py-1 text-xs font-bold text-[#5A685D]"
            >
              {t.common.close}
            </button>
          </div>

          {discoveryLoading ? (
            <p className="text-sm font-semibold text-[#5A685D]">{t.speak.checkingRefs}</p>
          ) : discoveryRes?.candidates?.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase text-[#5A685D]">{t.speak.possibleMatches}</p>
              {discoveryRes.candidates.map((cand, idx) => (
                <div key={idx} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F5EFE0] p-3 text-xs">
                  <div className="flex-1 min-w-[200px]">
                    <p className="font-extrabold text-[#1F2922]">
                      {cand.name}{" "}
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#1E4D2B]">
                        {cand.source}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[#5A685D]">{cand.description}</p>
                  </div>
                  {cand.product_id ? (
                    <button
                      type="button"
                      disabled={savingRegional}
                      onClick={() => handleConfirmExistingAlias(cand.product_id)}
                      className="rounded-lg bg-[#1E4D2B] px-3 py-2 text-xs font-bold text-white"
                    >
                      {t.speak.saveAliasFor} {cand.name}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setRegName(discoveringFor.item.heard || cand.name);
                        if (cand.suggested_category) setRegCategory(cand.suggested_category);
                        if (cand.suggested_unit) setRegUnit(cand.suggested_unit);
                      }}
                      className="rounded-lg bg-[#D6E7D4] px-3 py-2 text-xs font-bold text-[#1E4D2B]"
                    >
                      {t.speak.prefillBtn}
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : null}

          <form onSubmit={handleConfirmNewRegionalProduct} className="grid gap-2.5 border-t border-[#E5DFCE] pt-3 sm:grid-cols-4">
            <input
              type="text"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="Product Name"
              className="min-h-[44px] rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-sm font-bold"
            />
            <select
              value={regCategory}
              onChange={(e) => setRegCategory(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-sm font-semibold"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={regUnit}
              onChange={(e) => setRegUnit(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-sm font-semibold"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              step="any"
              value={regPrice}
              onChange={(e) => setRegPrice(e.target.value)}
              placeholder="Cost ₹ (optional)"
              className="min-h-[44px] rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-sm"
            />
            <button
              type="submit"
              disabled={savingRegional || !regName.trim()}
              className="sm:col-span-4 inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full bg-[#1E4D2B] px-5 text-sm font-bold text-white"
            >
              <Plus className="h-4 w-4" />
              <span>
                {savingRegional ? t.common.pleaseWait : `${t.speak.confirmAndSaveCatalog} "${regName || discoveringFor.item.heard}"`}
              </span>
            </button>
          </form>
        </section>
      )}

      {/* Centered Microphone Focus Card (Matching Reference Screen) */}
      <section className="stockpal-surface rounded-2xl p-6 sm:p-8 text-center space-y-5">
        <div className="flex justify-center">
          <button
            type="button"
            onMouseDown={handleMicPointerDown}
            onMouseUp={handleMicPointerUp}
            onTouchStart={(e) => {
              e.preventDefault();
              handleMicPointerDown();
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              handleMicPointerUp();
            }}
            disabled={loading}
            aria-label={t.speak.tapToSpeak}
            className={`flex h-24 w-24 items-center justify-center rounded-full border-8 transition ${
              recording
                ? "border-red-200 bg-red-600 text-white"
                : "border-[#E5EFE3] bg-[#1E4D2B] text-white hover:bg-[#163B20]"
            }`}
          >
            {recording ? <Square className="h-8 w-8 fill-current" /> : <Mic className="h-10 w-10" />}
          </button>
        </div>

        <div>
          <p className="text-xl font-extrabold text-[#1F2922]">
            {recording ? `${t.speak.listening} (${seconds}s / 30s)` : t.speak.tapToSpeak}
          </p>
          <p className="mt-1 text-base text-[#5A685D]">{t.speak.exampleHint}</p>
          {recording && livePreview && (
            <p className="mt-2 inline-block rounded-full bg-[#E5EFE3] px-4 py-1 text-sm font-bold text-[#1E4D2B]">
              &ldquo;{livePreview}&rdquo;
            </p>
          )}
        </div>

        <form onSubmit={handleTextSubmit} className="mx-auto flex max-w-xl items-center gap-2">
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={micDenied ? t.speak.micBlocked : t.speak.orType}
            className="min-h-[48px] flex-1 rounded-full border border-[#DCE3D5] bg-[#FBF7EC]/80 px-5 text-base outline-none focus:border-[#1E4D2B] focus:bg-white"
          />
          <button
            type="submit"
            disabled={!textInput.trim() || loading}
            aria-label={t.speak.sendBtn}
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full bg-[#1E4D2B] px-5 text-sm font-bold text-white disabled:opacity-45"
          >
            <Send className="h-4 w-4" />
            <span>{t.speak.sendBtn}</span>
          </button>
        </form>

        <div className="mx-auto max-w-2xl pt-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#5A685D]">{t.speak.quickTry}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {QUICK_SENTENCES.map((phrase) => (
              <button
                key={phrase}
                type="button"
                disabled={loading}
                onClick={() => handleVoiceResult({ text: phrase })}
                className="min-h-[38px] rounded-full border border-[#DCE3D5] bg-[#F5EFE0] px-3.5 text-sm font-semibold text-[#1F2922] hover:bg-[#E5EFE3] hover:text-[#1E4D2B]"
              >
                {phrase}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Recognized Messages & Items */}
      <section className="space-y-3">
        {messages.map((msg) => {
          const displayText = msg.id === "welcome" ? t.speak.welcomeBot : msg.text;
          return (
            <div key={msg.id} className="stockpal-surface rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-base font-bold text-[#1F2922]">{displayText}</p>
                {msg.sender === "assistant" && msg.id !== "welcome" && (
                  <button
                    type="button"
                    onClick={() => speakTextAloud(displayText)}
                    aria-label={t.speak.playReply}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-[#E5EFE3] text-[#1E4D2B]"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              {msg.items && msg.items.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase text-[#5A685D]">{t.speak.understoodTitle}</p>
                  {msg.items.map((item, idx) => (
                    <div
                      key={idx}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                        item.needs_check
                          ? "border-amber-200 bg-amber-50 text-amber-950"
                          : "border-[#DCE3D5] bg-[#E5EFE3]/60 text-[#1F2922]"
                      }`}
                    >
                      <div>
                        <p className="text-base font-extrabold">{resolveProductName(item)}</p>
                        {item.needs_check ? (
                          <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-amber-900">
                            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                            <span>{item.why || t.speak.checkLabel}</span>
                          </p>
                        ) : (
                          <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-[#1E4D2B]">
                            <CheckCircle2 className="h-4 w-4" />
                            <span>{t.speak.readyLabel}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-white px-3 py-1 text-sm font-extrabold text-[#1E4D2B]">
                          {item.qty !== null && item.qty !== undefined
                            ? `${item.qty} ${item.unit || ""}`
                            : "qty?"}
                        </span>
                        {item.needs_check && item.product_id === null && (
                          <button
                            type="button"
                            onClick={() => openDiscovery(msg.id, idx, item)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#1E4D2B] px-3.5 text-xs font-bold text-white"
                          >
                            <Search className="h-3.5 w-3.5" />
                            <span>{t.speak.lookupBtn} &ldquo;{item.heard}&rdquo;</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        <div ref={chatEndRef} />
      </section>
    </div>
  );
}
