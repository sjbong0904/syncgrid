import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SITE_NAME } from "@/lib/share-summary";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: `Privacy Policy | ${SITE_NAME}`,
  description: `How ${SITE_NAME} handles data, cookies, embedded players and advertising.`,
};

const EFFECTIVE_DATE = "December 9, 2026";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold text-zinc-50">{title}</h2>
      <div className="mt-3 space-y-3 text-zinc-300">{children}</div>
    </section>
  );
}

function A({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-rose-300 underline-offset-4 hover:underline">
      {children}
    </a>
  );
}

export default function PrivacyPage() {
  return (
    <>
      <main className="mx-auto max-w-2xl px-4 pb-16 pt-8 leading-7">
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-50">Privacy Policy</h1>
        <p className="mt-3 text-sm text-zinc-400">Effective {EFFECTIVE_DATE}</p>

        <p className="mt-6 text-zinc-300">
          {SITE_NAME} lets you watch YouTube and Twitch videos side by side in
          sync. We don&apos;t offer accounts and we don&apos;t ask for your name,
          email address or other personal details. This page explains what data
          is involved when you use the site.
        </p>

        <Section title="Data stored in your browser">
          <p>
            Your current session — the video links you added, their labels and
            offsets, your layout and display preferences, which channels you
            left out of the merged chat and, if you signed in with Twitch, your
            Twitch access token — is saved in your browser&apos;s local storage
            so it is still there when you come back.
            It stays on your device and is not sent to our servers. You can
            remove it with <em>Reset</em> in the viewer or by clearing your
            browser&apos;s site data.
          </p>
        </Section>

        <Section title="Share links">
          <p>
            The page address in the viewer contains your setup (video IDs,
            offsets, labels, layout and playback time) so you can copy and share
            it. Anyone you send a link to can see that information. When a link
            is opened or previewed (for example by a chat app), our server reads
            those parameters to build the page title and a preview image; it
            fetches public video thumbnails to do so.
          </p>
        </Section>

        <Section title="YouTube API Services">
          <p>
            {SITE_NAME} uses YouTube API Services to play YouTube videos through
            YouTube&apos;s official embedded player. By watching YouTube content on
            {" "}{SITE_NAME} you agree to the{" "}
            <A href="https://www.youtube.com/t/terms">YouTube Terms of Service</A>.
            YouTube&apos;s embedded player is provided by Google, which may collect
            data and set cookies as described in the{" "}
            <A href="https://policies.google.com/privacy">Google Privacy Policy</A>.
          </p>
          <p>
            We do not use YouTube API Services to access your YouTube account or
            any private data, and we do not store YouTube data on our servers.
          </p>
        </Section>

        <Section title="Twitch">
          <p>
            Twitch videos and channels play in Twitch&apos;s official embedded
            player, which may collect data and set cookies as described in the{" "}
            <A href="https://www.twitch.tv/p/legal/privacy-notice/">Twitch Privacy Notice</A>.
          </p>
          <p>
            The chat panel reads public Twitch chat for the live channels you
            added, straight from Twitch to your browser. Each channel&apos;s own
            tab shows Twitch&apos;s embedded chat.
          </p>
          <p>
            Signing in with Twitch is optional and only needed to send chat
            messages. Twitch then gives your browser an access token that lets
            {" "}{SITE_NAME} read and send chat as you and list the emotes you
            can use (the <code>chat:read</code>, <code>chat:edit</code> and{" "}
            <code>user:read:emotes</code> permissions), and shows your Twitch
            username in the panel. The emote list is fetched from Twitch by your
            browser for the emote picker and is not stored. The token is kept in your browser&apos;s local storage,
            checked with Twitch when you open the viewer and every hour, and is
            never sent to our servers. Messages you send go straight from your
            browser to Twitch. <em>Sign out</em> in the chat panel removes the
            token and asks Twitch to revoke it; you can also disconnect{" "}
            {SITE_NAME} under Connections in your Twitch settings.
          </p>
        </Section>

        <Section title="Advertising">
          <p>
            Our content pages (such as the home page and guides) may show ads.
            Ads are never shown in the video viewer. When ads are shown, they are
            served by Google AdSense or other third-party vendors.
          </p>
          <ul className="list-disc space-y-2 pl-5 marker:text-zinc-600">
            <li>
              Third-party vendors, including Google, use cookies to serve ads
              based on your prior visits to this website or other websites.
            </li>
            <li>
              Google&apos;s use of advertising cookies enables it and its partners
              to serve ads to you based on your visits to this and/or other sites
              on the Internet.
            </li>
            <li>
              You can opt out of personalized advertising in{" "}
              <A href="https://adssettings.google.com">Google Ads Settings</A>, or
              opt out of some third-party vendors&apos; cookies at{" "}
              <A href="https://www.aboutads.info/choices/">aboutads.info</A>.
            </li>
          </ul>
          <p>
            Visitors from the EEA, the UK and Switzerland are asked for consent
            through Google&apos;s consent message (a Google-certified consent
            management platform) before personalized ads or related cookies are
            used. You can change your choice at any time with the{" "}
            <em>Privacy choices</em> link in the site footer.
          </p>
        </Section>

        <Section title="Server logs">
          <p>
            Like most websites, our hosting provider automatically records basic
            request information such as IP address, browser type and the page
            requested. These logs are used to operate and secure the service and
            are kept only as long as needed for that purpose.
          </p>
        </Section>

        <Section title="Children">
          <p>
            {SITE_NAME} is not directed at children under 13, and we do not
            knowingly collect personal information from them.
          </p>
        </Section>

        <Section title="Changes">
          <p>
            We may update this policy as the service changes. The effective date
            at the top shows when it was last revised.
          </p>
        </Section>

        {CONTACT_EMAIL ? (
          <Section title="Contact">
            <p>
              Questions about this policy:{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-rose-300 underline-offset-4 hover:underline">
                {CONTACT_EMAIL}
              </a>
            </p>
          </Section>
        ) : null}
      </main>
    </>
  );
}
