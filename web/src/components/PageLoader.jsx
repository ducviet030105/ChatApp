import { Loader2Icon } from "lucide-react";

function PageLoader() {
  return (
    <div className="min-h-screen bg-base-100 flex flex-col items-center justify-center gap-3">
      <img
        src="/LogoTaMi.png"
        alt="TaMi"
        className="w-14 h-14 object-contain"
      />
      <Loader2Icon className="w-6 h-6 animate-spin text-primary" />
    </div>
  );
}

export default PageLoader;
