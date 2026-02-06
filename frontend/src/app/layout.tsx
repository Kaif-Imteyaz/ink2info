import type { Metadata } from "next";
import "./globals.css";
import { UserProvider } from "@/components/shared/UserContext";

export const metadata: Metadata = {
  title: "Ink2Info - Medical Prescription Digitization",
  description: "Convert handwritten medical prescriptions to structured EHR data",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <UserProvider>
          {children}
        </UserProvider>
      </body>
    </html>
  );
}
