import { useCallback, useEffect, useRef, useState } from "react";
import { Accessibility, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type Preferences = {
  highContrast: boolean;
  largeText: boolean;
  voiceGuidance: boolean;
};

const STORAGE_KEY = "wrcan-accessibility-preferences";
const DEFAULT_PREFERENCES: Preferences = {
  highContrast: false,
  largeText: false,
  voiceGuidance: false,
};

function readPreferences(): Preferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const value: unknown = JSON.parse(raw);
    if (value == null || typeof value !== "object") return DEFAULT_PREFERENCES;
    const stored = value as Record<string, unknown>;
    return {
      highContrast: stored["highContrast"] === true,
      largeText: stored["largeText"] === true,
      voiceGuidance: stored["voiceGuidance"] === true,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function accessibleName(element: Element) {
  const named = element.getAttribute("aria-label") || element.getAttribute("title");
  if (named?.trim()) return named.trim();
  const text = element.textContent?.replace(/\s+/g, " ").trim();
  if (text) return text;
  if (element instanceof HTMLInputElement) {
    return element.labels?.[0]?.textContent?.trim() || element.placeholder || "Input";
  }
  return "";
}

export function AccessibilityToolbar() {
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [ready, setReady] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speechMessage, setSpeechMessage] = useState("");
  const lastAnnouncement = useRef("");
  const guidanceTimer = useRef<number | null>(null);

  const speak = useCallback((text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeechMessage("Spoken guidance is not available in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeechMessage("");
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  useEffect(() => {
    setPreferences(readPreferences());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    root.classList.toggle("high-contrast", preferences.highContrast);
    root.classList.toggle("large-text", preferences.largeText);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  }, [preferences, ready]);

  useEffect(() => {
    if (!preferences.voiceGuidance) return;

    const announce = (target: EventTarget | null) => {
      if (!(target instanceof Element) || target.closest("[data-accessibility-toolbar]")) return;
      const control = target.closest("button, a[href], [role='tab'], [role='button']");
      if (!control) return;
      const name = accessibleName(control);
      if (!name || name === lastAnnouncement.current) return;
      lastAnnouncement.current = name;
      speak(name);
      if (guidanceTimer.current !== null) window.clearTimeout(guidanceTimer.current);
      guidanceTimer.current = window.setTimeout(() => {
        lastAnnouncement.current = "";
        guidanceTimer.current = null;
      }, 1200);
    };
    const onFocus = (event: FocusEvent) => announce(event.target);
    const onPointer = (event: PointerEvent) => announce(event.target);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("pointerover", onPointer);
    return () => {
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("pointerover", onPointer);
      if (guidanceTimer.current !== null) window.clearTimeout(guidanceTimer.current);
      guidanceTimer.current = null;
      lastAnnouncement.current = "";
    };
  }, [preferences.voiceGuidance, speak]);

  useEffect(() => () => stopSpeaking(), [stopSpeaking]);

  const readPage = () => {
    if (speaking) {
      stopSpeaking();
      return;
    }
    const main = document.querySelector("main");
    const text = main?.innerText.replace(/\s+/g, " ").trim();
    if (!text) {
      setSpeechMessage("There is no page text available to read.");
      return;
    }
    speak(text);
  };

  const toggle = (key: keyof Preferences, checked: boolean) => {
    setPreferences((current) => ({ ...current, [key]: checked }));
  };

  return (
    <div data-accessibility-toolbar className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50">
      <Dialog>
        <DialogTrigger asChild>
          <Button
            type="button"
            className="min-h-12 gap-2 rounded-full border border-primary-foreground/30 px-4 shadow-lg"
            aria-label="Open accessibility tools"
            title="Accessibility tools"
          >
            <Accessibility className="h-5 w-5" aria-hidden="true" />
            <span>Access</span>
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[82dvh] w-[calc(100vw-2rem)] max-w-md overflow-y-auto rounded-lg p-5">
          <DialogHeader>
            <DialogTitle>Accessibility</DialogTitle>
            <DialogDescription>Choose display and spoken guidance preferences for this device.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <label className="flex min-h-12 items-center justify-between gap-4 rounded-md border border-border p-3" htmlFor="access-high-contrast">
              <span className="font-medium">High contrast</span>
              <Switch
                id="access-high-contrast"
                checked={preferences.highContrast}
                onCheckedChange={(checked) => toggle("highContrast", checked)}
                aria-label="High contrast mode"
              />
            </label>
            <label className="flex min-h-12 items-center justify-between gap-4 rounded-md border border-border p-3" htmlFor="access-large-text">
              <span className="font-medium">Large text</span>
              <Switch
                id="access-large-text"
                checked={preferences.largeText}
                onCheckedChange={(checked) => toggle("largeText", checked)}
                aria-label="Large text mode"
              />
            </label>
            <label className="flex min-h-12 items-center justify-between gap-4 rounded-md border border-border p-3" htmlFor="access-voice-guidance">
              <span className="font-medium">Voice guidance</span>
              <Switch
                id="access-voice-guidance"
                checked={preferences.voiceGuidance}
                onCheckedChange={(checked) => toggle("voiceGuidance", checked)}
                aria-label="Voice guidance mode"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" className="min-h-12 flex-1" onClick={readPage}>
              {speaking ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
              {speaking ? "Stop reading" : "Read page aloud"}
            </Button>
            {speaking ? (
              <Button type="button" variant="outline" className="min-h-12" onClick={stopSpeaking}>
                Stop
              </Button>
            ) : null}
          </div>
          {speechMessage ? <p className="text-sm text-muted-foreground" role="status">{speechMessage}</p> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}