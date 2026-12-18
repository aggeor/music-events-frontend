import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ subsets: ["latin"] });
export const metadata = {
  title: "Maenox — Live music in Greece",
  description:
    "Explore concerts, parties and festivals across Greece. Search venues, pick dates and save shows.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={geist.className}>{children}</body>
    </html>
  );
}
