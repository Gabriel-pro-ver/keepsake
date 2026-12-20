import { SUPPORT_EMAIL } from '../lib/config'

const H = ({ children }: { children: string }) => <h2 className="serif" style={{ fontSize: 21, margin: '22px 0 6px' }}>{children}</h2>
const P = ({ children }: { children: React.ReactNode }) => <p style={{ margin: '0 0 10px', fontSize: 15, lineHeight: 1.55, color: 'var(--ink)' }}>{children}</p>

export function Legal() {
  return (
    <div>
      <h1 style={{ margin: 0, fontSize: 31 }}>Privacy and Terms</h1>
      <div style={{ fontSize: 13, color: 'var(--mute)', margin: '6px 0 4px' }}>In plain words. Last updated December 2026.</div>

      <H>What we keep</H>
      <P>Your email address, the photos and videos you upload, the names and captions you add, and the films we make from them. We keep them so they can sit in your vault.</P>

      <H>Who can see your keepsakes</H>
      <P>Only you, unless you share one. A shared link opens that one keepsake for anyone who has the link, so send it only to people you trust. The link is long and hard to guess, but it has no password.</P>

      <H>What we do not do</H>
      <P>We do not sell your photos or your details. We do not use your photos to train anything.</P>

      <H>Who helps us run Keepsake</H>
      <P>We use a few services to run the app: one stores your account and photos, one makes the films, one takes payments, and one hosts the website. They only receive what they need to do that job. Payments are handled by Whop, so we never see your card number.</P>

      <H>Deleting your things</H>
      <P>You can delete any keepsake from your vault. You can delete your whole account from your profile, which removes your photos, your keepsakes and your login. Films we have already made may stay on our film maker's servers for a short time before they expire. Deleting is permanent, so we cannot bring anything back.</P>

      <H>Photos of other people</H>
      <P>Only upload photos you have the right to use. If a photo shows a child, please make sure a parent or guardian is happy for it to be shared. Please do not upload anything illegal or harmful. We may remove content that breaks this rule.</P>

      <H>Payments and refunds</H>
      <P>The Christmas Pass is a single payment for a set number of HD films. Keepsake Plus is a yearly plan. If a film fails to make, it does not count against your films. If something goes wrong with a payment, contact us and we will put it right.</P>

      <H>Your films and music</H>
      <P>You own your photos and your films. Music in our films is licensed for use in Keepsake films. Please share them for personal use, and do not resell the music on its own.</P>

      <H>Changes</H>
      <P>We may update this page. If something important changes, we will say so in the app.</P>

      {SUPPORT_EMAIL && <><H>Questions</H><P>Write to us at <a href={`mailto:${SUPPORT_EMAIL}`} style={{ color: 'var(--main)' }}>{SUPPORT_EMAIL}</a>.</P></>}
    </div>
  )
}
