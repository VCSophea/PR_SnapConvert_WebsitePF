import { ImageResponse } from "next/og";
import { LogoMark } from "@/components/LogoMark";

const sizes: Record<string, number> = { "180.png": 180, "192.png": 192, "512.png": 512 };

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(sizes).map((name) => ({ name }));

/** App icons for phones. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const size = sizes[(await params).name];
  return new ImageResponse(
    // Phones cut their own shape out of the square, so the mark stays inside the safe middle.
    <LogoMark size={size} radius={0} scale={0.82} />,
    { width: size, height: size },
  );
}
