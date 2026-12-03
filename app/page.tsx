import { TrackingNumberForm } from "@/components/tracking-number-form";

export default function Home() {
  return (
    <main className="flex flex-1 justify-center p-8">
      <div className="my-auto w-full max-w-md">
        <h1 className="text-2xl font-semibold tracking-tight">
          Security deposit claims
        </h1>
        <TrackingNumberForm />
      </div>
    </main>
  );
}
