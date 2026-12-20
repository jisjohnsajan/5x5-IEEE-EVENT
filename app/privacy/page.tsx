export const metadata = { title: 'Privacy policy | Sleigh The Code' }

export default function Privacy() {
  return (
    <main className="privacyPage">
      <a href="/">← Sleigh The Code</a>
      <h1>Privacy policy</h1>
      <p>
        IEEE 5×5 organizers use Sleigh The Code to register participants, run timed activities, collect
        work and calculate rankings.
      </p>
      <h2>Accounts and submissions</h2>
      <p>
        Registration collects your name, admission number, optional VML number, email, phone number and class. We
        store a password hash and use a session cookie that lasts up to seven days. We record class
        changes, responses, timing, uploaded file details, reviews and scores.
      </p>
      <h2>Who can see your information</h2>
      <p>
        Organizers can view participant records, grade submissions and export reports containing contact
        details and marks. Admins can see the names and identifiers of other admins. Public leaderboards
        show participant names, results and rankings.
      </p>
      <h2>Google Drive and hosting</h2>
      <p>
        Vercel hosts the website and processes uploads. Supabase stores account and event records. Files
        go to the organizer’s Google Drive, with the admission number included in the filename.
        Participants do not have to connect a personal Drive account.
      </p>
      <p>
        The organizer authorizes Google Drive access for files created by or shared with this app. The
        server stores the authorization credential to upload work to the designated folder and records
        file identifiers for review. Drive sharing settings control who can open the files. The organizer
        can revoke authorization in{' '}
        <a href="https://myaccount.google.com/connections">Google Account connections</a>. Revoking
        access stops future uploads and leaves existing files in Drive.
      </p>
      <h2>Retention and requests</h2>
      <p>
        Event records and files do not expire automatically. To request access, correction or deletion,
        contact the organizers at{' '}
        <a href="mailto:motivationatpeak2@gmail.com">motivationatpeak2@gmail.com</a>. Include your
        admission number and leave out passwords.
      </p>
    </main>
  )
}
