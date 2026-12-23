"use client";

import { useLayoutEffect, useRef, type ComponentProps } from "react";

/* Liste déroulante des formulaires. React remet le formulaire à zéro après un
   enregistrement, mais oublie de mettre à jour l'option par défaut d'un <select> :
   l'ancienne valeur revenait à l'écran et repartait au prochain enregistrement.
   Non contrôlée : on la recrée quand la valeur en base change. Contrôlée : l'option
   par défaut suit la valeur choisie. */
export function Liste({ value, defaultValue, ref, ...props }: ComponentProps<"select">) {
  const interne = useRef<HTMLSelectElement>(null);
  useLayoutEffect(() => {
    if (value === undefined || !interne.current) return;
    for (const o of interne.current.options) o.defaultSelected = o.value === String(value);
  }, [value]);
  if (value !== undefined) return <select ref={interne} value={value} {...props} />;
  return <select ref={ref} key={String(defaultValue ?? "")} defaultValue={defaultValue} {...props} />;
}
