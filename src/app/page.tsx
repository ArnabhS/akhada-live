import Link from "next/link";

export default function Home() {
  return (
    <main>
      <h1 className="text-3xl font-bold">Akhada Live</h1>
      <p className="mt-3 text-neutral-600">
        Your home workout, called live like a cricket match, in your language. The app is
        being built; the Sarvam connection can be tested now.
      </p>
      <Link
        href="/status"
        className="mt-6 inline-block rounded-lg bg-neutral-900 px-5 py-3 font-medium text-white"
      >
        Check Sarvam connection
      </Link>
    </main>
  );
}
