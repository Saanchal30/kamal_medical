import {
  Activity,
  Apple,
  Baby,
  Cross,
  Droplets,
  HeartPulse,
  Pill,
  Sparkles,
} from "lucide-react";

export const CATEGORY_ICON_OPTIONS = [
  "Pill",
  "Baby",
  "Sparkles",
  "HeartPulse",
  "Activity",
  "Apple",
  "Droplets",
  "Cross",
] as const;

export function CategoryIcon({
  name,
  className = "h-5 w-5",
}: {
  name: string;
  className?: string;
}) {
  switch (name) {
    case "Pill":
      return <Pill className={className} strokeWidth={1.6} />;
    case "Baby":
      return <Baby className={className} strokeWidth={1.6} />;
    case "Sparkles":
      return <Sparkles className={className} strokeWidth={1.6} />;
    case "HeartPulse":
      return <HeartPulse className={className} strokeWidth={1.6} />;
    case "Activity":
      return <Activity className={className} strokeWidth={1.6} />;
    case "Apple":
      return <Apple className={className} strokeWidth={1.6} />;
    case "Droplets":
      return <Droplets className={className} strokeWidth={1.6} />;
    case "Cross":
      return <Cross className={className} strokeWidth={1.6} />;
    default:
      return <Pill className={className} strokeWidth={1.6} />;
  }
}
