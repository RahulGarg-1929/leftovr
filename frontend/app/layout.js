import { Inter, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import { ClerkProvider, SignedIn } from "@clerk/nextjs";
import { shadcn } from "@clerk/themes";
import Header from "@/components/Header";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { THEME_COLORS } from "@/lib/theme-colors";
import Logo from "@/components/Logo";
import PwaRegister from "@/components/PwaRegister";
import InstallAppButton from "@/components/InstallAppButton";
import MobileNav from "@/components/MobileNav";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
});

const SITE_URL = "https://leftovr.me";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Leftovr - Turn your leftovers into meals",
    template: "%s | Leftovr",
  },
  description:
    "Snap a photo of your fridge and Leftovr's AI suggests recipes from what you have. Browse world cuisines, save favorites and download recipes as PDFs.",
  applicationName: "Leftovr",
  openGraph: {
    title: "Leftovr - Turn your leftovers into meals",
    description:
      "Snap a photo of your fridge and get recipe ideas from what you already have.",
    url: SITE_URL,
    siteName: "Leftovr",
    type: "website",
  },
  // Installed on iPhone/iPad from Safari's "Add to Home Screen"
  appleWebApp: {
    capable: true,
    title: "Leftovr",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
};

export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
};

export default function RootLayout({ children }) {
  return (
    // After signing in or up from a modal, go to the app, not back to the landing page
    <ClerkProvider
      appearance={{ baseTheme: shadcn }}
      signInFallbackRedirectUrl="/dashboard"
      signUpFallbackRedirectUrl="/dashboard"
    >
      <html lang="en" suppressHydrationWarning>
        <body
          className={`${inter.variable} ${bricolage.variable} font-sans`}
        >
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <Header />
            <main className="min-h-screen">{children}</main>
            <Toaster richColors mobileOffset={{ bottom: "5.5rem" }} />
            <PwaRegister />

            {/* Footer */}
            <footer className="py-8 px-4 border-t border-ink-200 bg-ink-50">
              <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
                <Logo markClassName="size-8" textClassName="text-2xl" />
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <InstallAppButton />
                  <p className="text-ink-500 text-sm">
                    Cook more, waste less. Made by Rahul.
                  </p>
                </div>
              </div>
            </footer>

            {/* Phones: the header has no room for the main links */}
            <SignedIn>
              <MobileNav />
            </SignedIn>
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
