import { adsLive, adUnits, showAdPlaceholders, type AdSlot } from "@/config/ads";
import { AdSenseUnit } from "./AdSenseUnit";
import { BannerAd } from "./BannerAd";
import { NativeAd } from "./NativeAd";

// Fixed sizes reserve the space before the ad loads, which is what prevents layout shift.
const sizes: Record<AdSlot, string> = {
  top: "h-[50px] w-[320px] md:h-[90px] md:w-[728px]",
  middle: "h-[250px] w-[300px]",
  bottom: "h-[250px] w-[300px]",
  sidebar: "h-[600px] w-[160px]",
};

const hasAd = (slot: AdSlot) => (adsLive && Boolean(adUnits[slot])) || showAdPlaceholders;

export function AdBanner({ slot, label = "Advertisement", className = "" }: { slot: AdSlot; label?: string; className?: string }) {
  const unit = adsLive ? adUnits[slot] : null;
  if (!hasAd(slot)) return null;

  if (unit?.type === "native") {
    return <NativeAd src={unit.src} containerId={unit.containerId} label={label} className={className} />;
  }

  if (unit?.type === "banner") {
    return <BannerAd phone={unit.phone} desktop={unit.desktop} label={label} className={className} />;
  }

  return (
    <aside aria-label={label} className={`flex flex-col items-center ${className}`}>
      <p className="mb-1 text-xs text-muted">{label}</p>
      <div className={`max-w-full overflow-hidden ${sizes[slot]}`}>
        {unit?.type === "adsense" && <AdSenseUnit slotId={unit.slotId} />}
        {!unit && (
          <div className="grid h-full place-items-center rounded-xl border border-dashed border-slate-300 bg-slate-100/60 px-3 text-center text-sm dark:border-slate-600 dark:bg-slate-900/60 text-muted">
            Ad slot: {slot} (set it in src/config/ads.ts)
          </div>
        )}
      </div>
    </aside>
  );
}
