import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  MessageCircle,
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

const QUICK_SENTENCES = [
  "10 kilo rice bhejo",
  "Mahua ke 5 kilo add karo",
  "5 kilo bajra aur 3 kilo moong dal",
  "2 gaddi palak aur 1 gaddi dhaniya",
  "Chawal khatam ho raha hai",
  "Sugar bhi daalo",
  "Tel nahi chahiye",
  "500 kilo namak",
];

const CATEGORIES = ["regional_produce", "grain", "pulse", "green", "staple", "spice", "dairy", "other"];
const UNITS = ["kg", "l", "packet", "bundle", "pcs", "bag", "dozen", "box"];

function buildSpokenReply(data) {
  if (!data?.items || data.items.length === 0) {
    return "Koi valid item nahi mila. Kripya dubara bolein ya type karein.";
  }
  const parts = data.items.map((item) => {
    const label = item.heard || "item";
    if (item.needs_check) {
      return `${label} kripya check karein`;
    }
    if (item.action === "remove") {
      return `${label} hata diya`;
    }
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
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      sender: "assistant",
      text: "Namaste! Tap or hold the mic to speak in Hindi, Hinglish, English, or regional names (e.g. 'Mahua ke 5 kilo add karo'). Nothing is ordered until you confirm.",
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

  // Regional product discovery modal state
  const [discoveringFor, setDiscoveringFor] = useState(null); // { msgId, itemIdx, item }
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
  const textInputRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      try {
        speechRecRef.current?.stop();
      } catch {
        // ignore
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function resolveProductName(item) {
    if (item.product_id) {
      const found = products.find((p) => p.id === item.product_id);
      if (found) return found.name;
    }
    return item.heard || "Unknown item";
  }

  function speakTextAloud(text) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const hiVoice = voices.find((v) => v.lang.toLowerCase().startsWith("hi"));
    if (hiVoice) utter.voice = hiVoice;
    utter.lang = "hi-IN";
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
  }

  async function handleVoiceResult(payload, fallbackTranscript = "") {
    setLoading(true);
    setError("");
    try {
      let res;
      try {
        res = await sendVoice(payload);
      } catch (err) {
        const msg = String(err?.message || "");
        const isMissingKey =
          msg.toLowerCase().includes("speech api key") ||
          msg.toLowerCase().includes("not configured");

        if (payload.file && isMissingKey) {
          if (fallbackTranscript.trim()) {
            res = await sendVoice({ text: fallbackTranscript.trim() });
          } else {
            setError(
              "Live audio API key is not configured on this server. Speak in Chrome/Edge (browser voice) or type below."
            );
            textInputRef.current?.focus();
            return;
          }
        } else {
          throw err;
        }
      }

      const replySummary = buildSpokenReply(res);
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, sender: "user", text: res.transcript, mode: res.mode },
        {
          id: `a-${Date.now() + 1}`,
          sender: "assistant",
          text: replySummary,
          mode: res.mode,
          items: res.items || [],
        },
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

  function startBrowserSpeechCapture() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    liveTranscriptRef.current = "";
    setLivePreview("");
    if (!SpeechRec) return;

    try {
      const rec = new SpeechRec();
      rec.lang = "hi-IN";
      rec.interimResults = true;
      rec.continuous = true;
      rec.onresult = (event) => {
        let combined = "";
        for (let i = 0; i < event.results.length; i += 1) {
          combined += event.results[i][0]?.transcript || "";
        }
        const cleaned = combined.trim();
        liveTranscriptRef.current = cleaned;
        setLivePreview(cleaned);
      };
      rec.onerror = () => {};
      rec.start();
      speechRecRef.current = rec;
    } catch {
      speechRecRef.current = null;
    }
  }

  async function startRecording() {
    if (recording || loading) return;
    setError("");
    pressStartedAtRef.current = Date.now();

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMicDenied(true);
      setError("Microphone recording is not supported in this browser. Please type your order below.");
      textInputRef.current?.focus();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = getSupportedMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        clearInterval(timerRef.current);
        try {
          speechRecRef.current?.stop();
        } catch {
          // ignore
        }
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        setSeconds(0);

        await new Promise((r) => setTimeout(r, 250));
        const capturedText = liveTranscriptRef.current.trim();
        setLivePreview("");

        const type = recorder.mimeType || mimeType || "audio/webm";
        const ext = type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm";
        const blob = new Blob(chunksRef.current, { type });

        if (blob.size >= 200) {
          const file = new File([blob], `voice.${ext}`, { type });
          await handleVoiceResult({ file }, capturedText);
        } else if (capturedText) {
          await handleVoiceResult({ text: capturedText });
        }
      };

      startBrowserSpeechCapture();
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setSeconds(0);
      timerRef.current = setInterval(() => {
        setSeconds((prev) => {
          if (prev + 1 >= 30) {
            stopRecording();
            return 30;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setMicDenied(true);
      setError("Microphone permission was denied. You can type your order directly below.");
      textInputRef.current?.focus();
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4C1526]/10 px-3 py-0.5 text-xs font-bold text-[#4C1526]">
            <MessageCircle className="h-3.5 w-3.5" />
            Voice & Regional Product Ordering
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-[#4C1526]">Speak or type items</h1>
        </div>
        {latestItems.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onApplyVoiceItems(latestItems);
              navigate("/review");
            }}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#4C1526] px-5 text-base font-bold text-[#FBF7EF] shadow-sm hover:bg-[#6D1F37]"
          >
            <span>Apply & Review ({latestItems.length})</span>
            <ArrowRight className="h-5 w-5" />
          </button>
        )}
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />
      {notice && (
        <div role="status" className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">
          {notice}
        </div>
      )}

      {/* Regional Discovery & Confirmation Panel */}
      {discoveringFor && (
        <section className="rounded-[22px] border-2 border-[#E8B25A] bg-white p-5 shadow-md space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-[#4C1526]">
                &ldquo;{discoveringFor.item.heard}&rdquo; is not in your inventory yet
              </h2>
              <p className="text-xs text-[#6B4A54]">
                Confirm a match below or save it as a new regional product so future voice orders recognize it automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDiscoveringFor(null)}
              className="rounded-lg border border-[#4C1526]/20 px-3 py-1 text-xs font-bold text-[#4C1526]"
            >
              Close
            </button>
          </div>

          {discoveryLoading ? (
            <p className="text-sm font-semibold text-[#6B4A54]">Checking catalog and trusted references...</p>
          ) : discoveryRes?.candidates?.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-extrabold uppercase text-[#6B4A54]">Possible Matches</p>
              {discoveryRes.candidates.map((cand, idx) => (
                <div key={idx} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#4C1526]/12 bg-[#FBF7EF]/70 p-3 text-xs">
                  <div className="flex-1 min-w-[200px]">
                    <p className="font-extrabold text-[#1C0D12]">
                      {cand.name}{" "}
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#4C1526]">
                        Source: {cand.source}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[#6B4A54]">{cand.description}</p>
                  </div>
                  {cand.product_id ? (
                    <button
                      type="button"
                      disabled={savingRegional}
                      onClick={() => handleConfirmExistingAlias(cand.product_id)}
                      className="rounded-lg bg-[#4C1526] px-3 py-2 text-xs font-bold text-white"
                    >
                      Save as Alias for {cand.name}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setRegName(discoveringFor.item.heard || cand.name);
                        if (cand.suggested_category) setRegCategory(cand.suggested_category);
                        if (cand.suggested_unit) setRegUnit(cand.suggested_unit);
                      }}
                      className="rounded-lg bg-[#E8B25A] px-3 py-2 text-xs font-extrabold text-[#2E0915]"
                    >
                      Prefill Details
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : null}

          <form onSubmit={handleConfirmNewRegionalProduct} className="grid gap-2.5 border-t border-[#4C1526]/10 pt-3 sm:grid-cols-4">
            <input
              type="text"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="Confirmed Product Name"
              className="min-h-[44px] rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-sm font-bold"
            />
            <select
              value={regCategory}
              onChange={(e) => setRegCategory(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-sm font-semibold"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={regUnit}
              onChange={(e) => setRegUnit(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-sm font-semibold"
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
              className="min-h-[44px] rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-sm"
            />
            <button
              type="submit"
              disabled={savingRegional || !regName.trim()}
              className="sm:col-span-4 inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full bg-[#4C1526] px-5 text-sm font-extrabold text-[#FBF7EF]"
            >
              <Plus className="h-4 w-4" />
              <span>{savingRegional ? "Saving..." : `Confirm & Save "${regName || discoveringFor.item.heard}" to Catalog`}</span>
            </button>
          </form>
        </section>
      )}

      {/* Chat Thread */}
      <div className="flex h-[420px] flex-col overflow-hidden rounded-[22px] border border-[#4C1526]/12 bg-white shadow-2xs">
        <div className="flex-1 space-y-3 overflow-y-auto bg-[#FBF7EF]/70 p-4 sm:p-5">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-base shadow-2xs sm:max-w-[78%] ${
                  msg.sender === "user"
                    ? "rounded-br-xs bg-[#4C1526] text-[#FBF7EF]"
                    : "rounded-bl-xs border border-[#4C1526]/12 bg-white text-[#1C0D12]"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold leading-snug">{msg.text}</p>
                  {msg.sender === "assistant" && msg.id !== "welcome" && (
                    <button
                      type="button"
                      onClick={() => speakTextAloud(msg.text)}
                      aria-label="Play spoken reply"
                      className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-[#FBF7EF] text-[#4C1526]"
                    >
                      <Volume2 className="h-5 w-5" />
                    </button>
                  )}
                </div>

                {msg.items && msg.items.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {msg.items.map((item, idx) => (
                      <div
                        key={idx}
                        className={`rounded-xl border p-3 ${
                          item.needs_check
                            ? "border-[#E8B25A] bg-amber-50 text-amber-950"
                            : "border-emerald-200 bg-emerald-50/60 text-emerald-950"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-extrabold">{resolveProductName(item)}</span>
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-lg bg-white px-2.5 py-0.5 text-sm font-bold text-[#4C1526]">
                              {item.qty !== null && item.qty !== undefined
                                ? `${item.qty} ${item.unit || ""}`
                                : "qty?"}
                            </span>
                            <span className="rounded-lg bg-[#4C1526] px-2.5 py-0.5 text-xs font-bold uppercase text-[#E8B25A]">
                              {item.action}
                            </span>
                          </div>
                        </div>

                        {item.needs_check ? (
                          <div className="mt-2 space-y-1.5">
                            <div className="flex items-center gap-1.5 text-sm font-bold text-amber-900">
                              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                              <span>{item.why || "Please check item details"}</span>
                            </div>
                            {item.clarification_question && (
                              <p className="text-xs font-semibold text-[#4C1526]">
                                {item.clarification_question}
                              </p>
                            )}
                            {item.product_id === null && (
                              <button
                                type="button"
                                onClick={() => openDiscovery(msg.id, idx, item)}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#4C1526] px-3 text-xs font-bold text-[#FBF7EF]"
                              >
                                <Search className="h-3.5 w-3.5" />
                                <span>Lookup / Add &ldquo;{item.heard}&rdquo;</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="mt-1 flex items-center gap-1 text-sm font-semibold text-emerald-800">
                            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                            <span>Ready for review</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {recording && livePreview && (
            <div className="flex justify-end">
              <div className="rounded-2xl rounded-br-xs border border-[#E8B25A] bg-[#4C1526]/85 px-4 py-2 text-sm font-semibold text-[#FBF7EF]">
                Listening: &ldquo;{livePreview}&rdquo;
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <div className="border-t border-[#4C1526]/10 bg-white p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center gap-3">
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
              className={`flex min-h-[50px] flex-1 items-center justify-center gap-2.5 rounded-full px-5 text-base font-extrabold transition ${
                recording ? "bg-rose-700 text-white" : "bg-[#4C1526] text-[#FBF7EF] hover:bg-[#6D1F37]"
              }`}
            >
              {recording ? (
                <>
                  <Square className="h-5 w-5 fill-current" />
                  <span>Listening... Tap to Send ({seconds}s / 30s)</span>
                </>
              ) : (
                <>
                  <Mic className="h-5 w-5 text-[#E8B25A]" />
                  <span>Tap or Hold to Speak (30s max)</span>
                </>
              )}
            </button>
          </div>

          <form onSubmit={handleTextSubmit} className="flex items-center gap-2">
            <input
              ref={textInputRef}
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={
                micDenied
                  ? "Mic blocked — type order here (e.g. Mahua ke 5 kilo add karo)"
                  : "Or type in Hindi / Hinglish (e.g. Mahua ke 5 kilo add karo)"
              }
              className="min-h-[48px] flex-1 rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-4 text-base outline-none focus:border-[#4C1526] focus:bg-white"
            />
            <button
              type="submit"
              disabled={!textInput.trim() || loading}
              aria-label="Send text order"
              className="inline-flex min-h-[48px] min-w-[56px] items-center justify-center rounded-xl bg-[#E8B25A] px-4 text-base font-extrabold text-[#2E0915] disabled:opacity-45"
            >
              <Send className="h-5 w-5" />
            </button>
          </form>
        </div>
      </div>

      <div className="rounded-[20px] border border-[#4C1526]/10 bg-white p-4">
        <p className="text-sm font-bold text-[#6B4A54]">Quick Phrases (Tap to test):</p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {QUICK_SENTENCES.map((phrase) => (
            <button
              key={phrase}
              type="button"
              disabled={loading}
              onClick={() => handleVoiceResult({ text: phrase })}
              className="min-h-[44px] rounded-full border border-[#4C1526]/18 bg-[#FBF7EF] px-4 py-1 text-sm font-bold text-[#4C1526] hover:border-[#4C1526] hover:bg-[#E8B25A]/25"
            >
              {phrase}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
