'use client';
export default function WorkspaceError({reset}:{error:Error;reset:()=>void}) {
  return <main className="enquiry-page"><section className="card enquiry-form">
    <h1>Workspace unavailable</h1>
    <p>The application could not load the workspace. If you are using PostgreSQL, check the local database setup described in the environment guide and confirm SQL 002 has been applied.</p>
    <button className="btn primary" onClick={reset}>Try again</button>
  </section></main>;
}
