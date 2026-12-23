"use client";

import { useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";

type Api = { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id: string) => void; remove: (id: string) => void };
declare global { interface Window { turnstile?: Api } }

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let chargement: Promise<Api> | null = null;

function charger() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  chargement ??= new Promise<Api>((ok, ko) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => (window.turnstile ? ok(window.turnstile) : ko(new Error("Turnstile absent")));
    s.onerror = () => { chargement = null; s.remove(); ko(new Error("Turnstile non chargé")); };
    document.head.append(s);
  });
  return chargement;
}

/* Vérification anti-robot (Cloudflare Turnstile). Ne rend rien tant que la clé publique
   n'est pas configurée. Affichée à la main : le widget apparaît aussi quand on arrive par
   un lien interne, et il redemande un jeton après chaque envoi (un jeton ne sert qu'une fois,
   sinon la personne qui corrige son formulaire était refusée jusqu'au rechargement). */
export function Turnstile({ siteKey }: { siteKey: string }) {
  const boite = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const envoye = useRef(false);
  const { pending } = useFormStatus();

  useEffect(() => {
    if (!siteKey) return;
    let actif = true;
    charger()
      .then((api) => {
        if (actif && boite.current && !widget.current) widget.current = api.render(boite.current, { sitekey: siteKey, language: "fr", theme: "light" });
      })
      .catch((e) => console.error("[anti-robot]", e));
    return () => {
      actif = false;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, [siteKey]);

  useEffect(() => {
    if (pending) envoye.current = true;
    else if (envoye.current) {
      envoye.current = false;
      if (widget.current) window.turnstile?.reset(widget.current);
    }
  }, [pending]);

  if (!siteKey) return null;
  return <div ref={boite} className="min-h-[65px]" />;
}
