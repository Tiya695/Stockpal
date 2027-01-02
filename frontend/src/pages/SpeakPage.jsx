import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Plus,
  Search,
  Send,
  Volume2,
} from "lucide-react";
import {
  addProductAlias,
  createProduct,
  discoverProduct,
  getVoiceStatus,
  sendVoice,
} from "../api";
import EmoteBuddy from "../components/EmoteBuddy";
import ErrorBanner from "../components/ErrorBanner";
import {
  formatNum,
  translateProductName,
  translateUnit,
  useLanguage,
} from "../i18n";

const QUICK_SENTENCES_EN = [
  "10 kilo rice bhejo",
  "2 packet chai ki patti bhejo",
  "Mahua ke 5 kilo add karo",
  "5 kilo bajra aur 3 kilo moong dal",
  "2 gaddi palak aur 1 gaddi dhaniya",
];

const QUICK_SENTENCES_HI = [
  "१० किलो चावल भेजो",
  "२ पैकेट चाय की पत्ती भेजो",
  "महुआ के ५ किलो जोड़ो",
  "५ किलो बाजरा और ३ किलो मूंग दाल",
  "२ गड्डी पालक और १ गड्डी धनिया",
];

const CATEGORIES = ["regional_produce", "grain", "pulse", "green", "staple", "spice", "dairy", "other"];
const UNITS = ["kg", "l", "packet", "bundle", "pcs", "bag", "dozen", "box"];

function buildSpokenReply(data, lang = "en", products = []) {
  if (!data?.items || data.items.length === 0) {
    return lang === "hi"
      ? "कोई स्पष्ट सामान नहीं मिला। कृपया दोहराएं या नीचे लिखें।"
      : "No valid order items detected. Please try again or type below.";
  }
  const preferHi = lang === "hi" || data.detected_language === "hi";
  const parts = data.items.map((item) => {
    const prod = item.product_id ? products.find((p) => p.id === item.product_id) : null;
    const label = prod
      ? translateProductName(prod.name, preferHi ? "hi" : "en", prod.aliases, prod.name_hi)
      : item.heard || "item";
    const qtyTxt = item.qty !== null && item.qty !== undefined ? formatNum(item.qty, preferHi ? "hi" : "en") : "";
    const unitTxt = item.unit ? translateUnit(item.unit, preferHi ? "hi" : "en") : "";
    if (item.product_id === null && item.discovery_candidates?.length > 0) {
      const top = item.discovery_candidates[0];
      const topTitle = (preferHi ? top.hindi_name : top.english_name) || top.name;
      return preferHi
        ? `${label}: विकिपीडिया खोज '${topTitle}' — क्या आप यही पूछ रहे थे?`
        : `${label}: Wikipedia found '${topTitle}' — is this what you meant?`;
    }
    if (item.needs_check) {
      return preferHi ? `${label} (कृपया मात्रा जांचें)` : `${label} (please check quantity)`;
    }
    if (item.action === "remove") {
      return preferHi ? `${label} हटाया गया` : `Removed ${label}`;
    }
    return preferHi
      ? `${qtyTxt} ${unitTxt} ${label} जोड़ा गया`.trim()
      : `Added ${qtyTxt} ${unitTxt} ${label}`.trim();
  });
  return parts.join(" • ");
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
  const { t, lang } = useLanguage();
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
  const [speechConfigured, setSpeechConfigured] = useState(false);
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
  const speechErrorRef = useRef("");
  const speechModeRef = useRef("browser");
  const liveTranscriptRef = useRef("");
  const pressStartedAtRef = useRef(0);
  const chatEndRef = useRef(null);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    getVoiceStatus()
      .then((res) => setSpeechConfigured(Boolean(res?.speech_api_configured)))
      .catch(() => setSpeechConfigured(false));
  }, []);

  useEffect(() => {
    if (messages.length > 1) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [messages.length]);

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
    if (found) return translateProductName(found.name, lang, found.aliases, found.name_hi);
    return translateProductName(item.heard, lang);
  }

  function formatCandidateTitle(cand, itemLang) {
    const preferHi = itemLang === "hi" || lang === "hi";
    if (preferHi && cand.hindi_name) return cand.hindi_name;
    if (!preferHi && cand.english_name) return cand.english_name;
    return cand.name;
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
      const reply = buildSpokenReply(res, lang, products);
      const msgId = `a-${Date.now() + 1}`;

      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, sender: "user", text: userText },
        { id: msgId, sender: "assistant", text: reply, items: res.items || [] },
      ]);

      if (res.items && res.items.length > 0) {
        setLatestItems((prev) => [...prev, ...res.items]);
        // If Google/Web research ran automatically in /voice for an unknown term, open confirmation directly
        const unknownIdx = res.items.findIndex(
          (it) => it.product_id === null && (it.discovery_candidates?.length > 0 || it.heard)
        );
        if (unknownIdx !== -1 && res.items[unknownIdx].discovery_candidates?.length > 0) {
          const uk = res.items[unknownIdx];
          setDiscoveringFor({ msgId, itemIdx: unknownIdx, item: uk });
          const top = uk.discovery_candidates[0];
          const preferredName = formatCandidateTitle(top, uk.detected_language || res.detected_language);
          setRegName(preferredName || uk.heard || "");
          setRegCategory(top.suggested_category || "regional_produce");
          setRegUnit(uk.unit || top.suggested_unit || "kg");
          setRegPrice("");
          setDiscoveryRes({
            query: uk.heard,
            detected_language: uk.detected_language || res.detected_language || lang,
            candidates: uk.discovery_candidates,
            requires_user_confirmation: true,
            message: t.speak.autoResearchPrompt,
          });
        }
      }
    } catch (err) {
      setError(err?.message || "Could not process voice note.");
    } finally {
      setLoading(false);
    }
  }

  async function handleQuickConfirmCandidate(cand, msgId, itemIdx, item) {
    if (savingRegional) return;
    setSavingRegional(true);
    setError("");
    try {
      const targetLang = item.detected_language || lang;
      if (cand.product_id) {
        const updated = await addProductAlias(cand.product_id, item.heard);
        if (onProductsChanged) {
          onProductsChanged(products.map((p) => (p.id === updated.id ? updated : p)));
        }
        setDiscoveringFor({ msgId, itemIdx, item });
        applyResolvedProductToChat(updated);
        setNotice(`Saved alias "${item.heard}" for ${translateProductName(updated.name, lang, updated.aliases, updated.name_hi)}.`);
        return;
      }

      const chosenName = formatCandidateTitle(cand, targetLang);
      const aliasList = Array.from(
        new Set(
          [
            item.heard,
            chosenName,
            cand.name,
            cand.english_name,
            cand.hindi_name,
          ]
            .filter(Boolean)
            .map((s) => String(s).trim().toLowerCase())
        )
      );
      const created = await createProduct({
        name: chosenName,
        category: cand.suggested_category || "regional_produce",
        unit: item.unit || cand.suggested_unit || "kg",
        aliases: aliasList,
        cost_price: null,
        opening_stock: 0,
      });
      if (onProductsChanged) {
        onProductsChanged([...products.filter((p) => p.id !== created.id), created]);
      }
      setDiscoveringFor({ msgId, itemIdx, item });
      applyResolvedProductToChat(created);
      setNotice(`Saved "${created.name}" (${translateUnit(created.unit, lang)}) to your catalog for future voice orders.`);
    } catch (err) {
      setError(err?.message || "Could not confirm researched item.");
    } finally {
      setSavingRegional(false);
    }
  }

  async function openDiscovery(msgId, itemIdx, item) {
    setDiscoveringFor({ msgId, itemIdx, item });
    const prefName =
      item.discovery_candidates?.length > 0
        ? formatCandidateTitle(item.discovery_candidates[0], item.detected_language || lang)
        : item.heard || "";
    setRegName(prefName || item.heard || "");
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
      rec.lang = lang === "hi" ? "hi-IN" : "en-IN";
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

  function startStandaloneBrowserSpeech() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError(
        lang === "hi"
          ? "इस ब्राउज़र में सीधी आवाज़ पहचान उपलब्ध नहीं है। कृपया नीचे अपना ऑर्डर लिखें या क्विक वाक्यांश चुनें।"
          : "Live browser speech recognition isn't supported in this browser. Type your order below or tap a quick phrase."
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = lang === "hi" ? "hi-IN" : "en-IN";
      rec.interimResults = true;
      rec.continuous = true;
      liveTranscriptRef.current = "";
      speechErrorRef.current = "";
      speechModeRef.current = "browser";

      rec.onresult = (event) => {
        let txt = "";
        for (let i = 0; i < event.results.length; i++) {
          txt += event.results[i][0].transcript + " ";
        }
        const cleaned = txt.trim();
        liveTranscriptRef.current = cleaned;
        setLivePreview(cleaned);
      };

      rec.onerror = (ev) => {
        const code = ev?.error || "";
        if (code === "not-allowed" || code === "service-not-allowed") {
          speechErrorRef.current = code;
          setMicDenied(true);
          setError(t.speak.micBlocked);
        } else if (code === "network") {
          speechErrorRef.current = code;
          setError(
            lang === "hi"
              ? "ब्राउज़र स्पीच सेवा से कनेक्ट नहीं हो सका। कृपया नीचे लिखकर ऑर्डर भेजें।"
              : "Browser speech service could not connect right now. Please type your order below or tap a quick phrase."
          );
        } else if (code === "audio-capture") {
          speechErrorRef.current = code;
          setError(
            lang === "hi"
              ? "माइक्रोफ़ोन नहीं मिला। कृपया माइक जांचें या नीचे लिखें।"
              : "No working microphone detected. Check your mic or type your order below."
          );
        }
      };

      rec.onend = async () => {
        clearInterval(timerRef.current);
        setRecording(false);
        const captured = liveTranscriptRef.current.trim();
        if (captured) {
          await handleVoiceResult({ text: captured });
        } else if (!speechErrorRef.current) {
          setNotice(
            lang === "hi"
              ? "कोई आवाज़ नहीं सुनाई दी — दुबारा टैप करके बोलें या नीचे लिखें।"
              : "Didn't catch any speech — tap again, speak near your mic, or type below."
          );
        }
      };

      speechRecRef.current = rec;
      rec.start();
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

  async function startRecording() {
    setError("");
    setNotice("");
    setMicDenied(false);
    setLivePreview("");
    liveTranscriptRef.current = "";

    // When no cloud speech key is configured on the server, use standalone browser
    // SpeechRecognition cleanly without locking the mic inside MediaRecorder.
    if (!speechConfigured) {
      startStandaloneBrowserSpeech();
      return;
    }

    speechModeRef.current = "cloud";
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
            await new Promise((r) => setTimeout(r, 250));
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
    if (speechModeRef.current === "browser") {
      try {
        speechRecRef.current?.stop();
      } catch {
        setRecording(false);
      }
      return;
    }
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
    <div className="space-y-6">
      <div className="flex flex-col items-center gap-4 border-b border-[#E2E8F0] pb-5 text-center">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">{t.speak.title}</h1>
          <p className="mt-1.5 text-base text-[#475569]">{t.speak.subtitle}</p>
        </div>
        {latestItems.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onApplyVoiceItems(latestItems);
              navigate("/review");
            }}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#B91C1C] px-6 text-base font-semibold text-white shadow-sm hover:bg-[#881313]"
          >
            <span>{t.speak.confirmBtn} ({latestItems.length})</span>
            <ArrowRight className="h-5 w-5" />
          </button>
        )}
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />
      {notice && (
        <div role="status" className="rounded-2xl border border-[#FECACA] bg-[#FFF5F5] px-4 py-3 text-sm font-bold text-[#B91C1C]">
          {notice}
        </div>
      )}

      {/* Regional Discovery & Confirmation Panel */}
      {discoveringFor && (
        <section className="stockpal-surface rounded-3xl border-2 border-[#F4B83A] p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-[#0F172A]">
                &ldquo;{discoveringFor.item.heard}&rdquo; {t.speak.notInInvHeading}
              </h2>
              <p className="text-sm text-[#475569]">{t.speak.notInInvSub}</p>
            </div>
            <button
              type="button"
              onClick={() => setDiscoveringFor(null)}
              className="rounded-full border border-[#E2E8F0] px-3.5 py-1 text-xs font-bold text-[#475569]"
            >
              {t.common.close}
            </button>
          </div>

          {discoveryLoading ? (
            <p className="text-sm font-semibold text-[#475569]">{t.speak.checkingRefs}</p>
          ) : discoveryRes?.candidates?.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase text-[#475569]">{t.speak.possibleMatches}</p>
              {discoveryRes.candidates.map((cand, idx) => {
                const candTitle = formatCandidateTitle(cand, discoveringFor.item.detected_language || lang);
                return (
                <div key={idx} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F8FAFC] p-3.5 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold text-[#0F172A]">
                      {candTitle}{" "}
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#B91C1C]">
                        {cand.source}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[#475569]">{cand.description}</p>
                  </div>
                  {cand.product_id ? (
                    <button
                      type="button"
                      disabled={savingRegional}
                      onClick={() => handleConfirmExistingAlias(cand.product_id)}
                      className="rounded-full bg-[#B91C1C] px-4 py-2 text-xs font-bold text-white"
                    >
                      {t.speak.saveAliasFor} {candTitle}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setRegName(candTitle || discoveringFor.item.heard);
                        if (cand.suggested_category) setRegCategory(cand.suggested_category);
                        if (cand.suggested_unit) setRegUnit(cand.suggested_unit);
                      }}
                      className="rounded-full bg-[#FEE2E2] px-4 py-2 text-xs font-bold text-[#B91C1C]"
                    >
                      {t.speak.prefillBtn}
                    </button>
                  )}
                </div>
                );
              })}
            </div>
          ) : null}

          <form onSubmit={handleConfirmNewRegionalProduct} className="grid gap-2.5 border-t border-[#E2E8F0] pt-3 sm:grid-cols-4">
            <input
              type="text"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="Product Name"
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm font-bold"
            />
            <select
              value={regCategory}
              onChange={(e) => setRegCategory(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm font-semibold"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={regUnit}
              onChange={(e) => setRegUnit(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm font-semibold"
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
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm"
            />
            <button
              type="submit"
              disabled={savingRegional || !regName.trim()}
              className="sm:col-span-4 inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full bg-[#B91C1C] px-5 text-sm font-bold text-white"
            >
              <Plus className="h-4 w-4" />
              <span>
                {savingRegional ? t.common.pleaseWait : `${t.speak.confirmAndSaveCatalog} "${regName || discoveringFor.item.heard}"`}
              </span>
            </button>
          </form>
        </section>
      )}

      {/* Interactive Glossy Purple Emote Voice Hero (No Mic Icon — Click/Hold Emote to Speak) */}
      <section className="stockpal-mesh-hero relative overflow-hidden rounded-3xl border border-[#FECACA]/60 p-6 sm:p-10 text-center space-y-5">
        <div className="flex items-center justify-center py-3">
          <EmoteBuddy
            size="lg"
            recording={recording}
            disabled={loading}
            ariaLabel={t.speak.tapToSpeak}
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
          />
        </div>

        <div>
          <p className="text-xl font-bold text-[#0F172A]">
            {recording ? `${t.speak.listening} (${seconds}s / 30s)` : t.speak.tapToSpeak}
          </p>
          <p className="mt-1 text-base font-medium text-[#475569]">{t.speak.exampleHint}</p>
          {recording && livePreview && (
            <p className="mt-2 inline-block rounded-full border border-[#FECACA] bg-white px-4 py-1 text-sm font-bold text-[#B91C1C] shadow-xs">
              &ldquo;{livePreview}&rdquo;
            </p>
          )}
        </div>

        <form onSubmit={handleTextSubmit} className="mx-auto flex w-full max-w-xl flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={micDenied ? t.speak.micBlocked : t.speak.orType}
            className="min-h-[48px] min-w-0 flex-1 rounded-full border border-[#E2E8F0] bg-white px-5 text-base shadow-xs outline-none focus:border-[#B91C1C]"
          />
          <button
            type="submit"
            disabled={!textInput.trim() || loading}
            aria-label={t.speak.sendBtn}
            className="inline-flex min-h-[48px] w-full shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#B91C1C] px-6 text-sm font-semibold text-white shadow-sm hover:bg-[#881313] disabled:opacity-45 sm:w-auto"
          >
            <Send className="h-4 w-4" />
            <span>{t.speak.sendBtn}</span>
          </button>
        </form>

        <div className="mx-auto max-w-2xl pt-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#B91C1C]">{t.speak.quickTry}</p>
          <div className="mt-2.5 flex flex-wrap justify-center gap-2">
            {(lang === "hi" ? QUICK_SENTENCES_HI : QUICK_SENTENCES_EN).map((phrase) => (
              <motion.button
                key={phrase}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                disabled={loading}
                onClick={() => handleVoiceResult({ text: phrase })}
                className="min-h-[38px] rounded-full border border-[#E2E8F0] bg-white px-4 text-sm font-medium text-[#0F172A] shadow-2xs transition hover:border-[#B91C1C] hover:bg-[#FFF5F5] hover:text-[#B91C1C]"
              >
                {phrase}
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {/* Recognized Messages & Items */}
      <section className="space-y-3">
        {messages.map((msg) => {
          const displayText = msg.id === "welcome" ? t.speak.welcomeBot : msg.text;
          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="stockpal-surface rounded-2xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-base font-bold text-[#0F172A]">{displayText}</p>
                {msg.sender === "assistant" && msg.id !== "welcome" && (
                  <button
                    type="button"
                    onClick={() => speakTextAloud(displayText)}
                    aria-label={t.speak.playReply}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-[#FFF5F5] text-[#B91C1C]"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              {msg.items && msg.items.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#64748B]">{t.speak.understoodTitle}</p>
                  {msg.items.map((item, idx) => (
                    <div
                      key={idx}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                        item.needs_check
                          ? "border-amber-200 bg-amber-50 text-[#0F172A]"
                          : "border-[#FECACA] bg-[#FFF5F5]/70 text-[#0F172A]"
                      }`}
                    >
                      <div>
                        <p className="text-base font-bold">{resolveProductName(item)}</p>
                        {item.needs_check ? (
                          <div className="mt-0.5 space-y-1">
                            <p className="flex items-center gap-1 text-sm font-semibold text-amber-800">
                              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                              <span>{item.why || t.speak.checkLabel}</span>
                            </p>
                            {item.clarification_question && (
                              <p className="text-xs font-semibold text-[#B91C1C]">
                                {item.clarification_question}
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-[#B91C1C]">
                            <CheckCircle2 className="h-4 w-4 text-[#DC2626]" />
                            <span>{t.speak.readyLabel}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1 text-sm font-bold text-[#B91C1C]">
                          {item.qty !== null && item.qty !== undefined
                            ? `${formatNum(item.qty, lang)} ${translateUnit(item.unit, lang)}`
                            : "qty?"}
                        </span>
                        {item.needs_check && item.product_id === null && (
                          <button
                            type="button"
                            onClick={() => openDiscovery(msg.id, idx, item)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#B91C1C] px-4 text-xs font-bold text-white"
                          >
                            <Search className="h-3.5 w-3.5" />
                            <span>{t.speak.lookupBtn} &ldquo;{item.heard}&rdquo;</span>
                          </button>
                        )}
                      </div>
                      {item.needs_check && item.product_id === null && item.discovery_candidates?.length > 0 && (
                        <div className="w-full border-t border-amber-200/70 pt-2.5 text-xs space-y-1.5">
                          <p className="font-bold text-[#0F172A]">{t.speak.autoResearchPrompt}</p>
                          <div className="flex flex-wrap gap-2">
                            {item.discovery_candidates.slice(0, 3).map((cand, cIdx) => {
                              const candLabel = formatCandidateTitle(cand, item.detected_language || lang);
                              return (
                                <button
                                  key={cIdx}
                                  type="button"
                                  disabled={savingRegional}
                                  onClick={() => handleQuickConfirmCandidate(cand, msg.id, idx, item)}
                                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#B91C1C]/35 bg-white px-3.5 py-1 font-bold text-[#B91C1C] hover:bg-[#B91C1C] hover:text-white"
                                >
                                  <span>{candLabel}</span>
                                  <span className="text-[10px] opacity-75">({cand.source})</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          );
        })}
        <div ref={chatEndRef} />
      </section>
    </div>
  );
}
