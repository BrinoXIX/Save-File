import { useState, useEffect, useSyncExternalStore } from "react";
import { supabase } from "./supabase";
type Product = "screenfile" | "savefile";
let logos: Partial<Record<Product, string>> = {};
let flight: Promise<void> | undefined,
  revision = 0;
const listeners = new Set<() => void>();
function notify() {
  for (const fn of listeners) fn();
}
function refresh() {
  if (!supabase || flight) return flight;
  const start = revision;
  flight = (async () => {
    const { data, error } = await supabase!
      .from("sf_site_logos")
      .select("product,image");
    if (!error && start === revision) {
      logos = Object.fromEntries(data.map((row) => [row.product, row.image]));
      notify();
    }
  })()
    .catch(() => {})
    .finally(() => {
      flight = undefined;
    });
  return flight;
}
function subscribe(fn: () => void) {
  if (!listeners.size) {
    void refresh();
    window.addEventListener("focus", refresh);
  }
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
    if (!listeners.size) window.removeEventListener("focus", refresh);
  };
}
export function useLogo(product: Product) {
  return useSyncExternalStore(
    subscribe,
    () => logos[product],
    () => undefined,
  );
}
export async function publishLogo(product: Product, image: string) {
  const table = supabase!.from("sf_site_logos");
  const result = image
    ? await table.upsert({ product, image }).select("product").single()
    : await table.delete().eq("product", product).select("product").single();
  if (result.error)
    throw Error(
      "Could not update this logo. Check your connection and owner access.",
    );
  revision++;
  logos = { ...logos, [product]: image };
  notify();
}
export default function Brand({ screen = false }: { screen?: boolean }) {
  const name = screen ? "ScreenFile" : "SaveFile",
    product = screen ? "screenfile" : "savefile";
  const base = "/" + product;
  const logo = useLogo(product);
  const [bad, fail] = useState("");
  useEffect(() => {
    fail("");
  }, [product]);
  if (logo && logo !== bad)
    return (
      <span className="brandPair">
        <img
          className="siteWordmark"
          alt={name}
          src={logo}
          onError={() => fail(logo)}
        />
      </span>
    );
  return (
    <span className="brandPair">
      <img className="boneLogo" src={base + ".svg?v=31"} alt={name} />
      <img className="inkLogo" src={base + "-ink.svg?v=31"} alt={name} />
    </span>
  );
}
