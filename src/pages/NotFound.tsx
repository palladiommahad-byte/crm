import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Home, AlertCircle } from "lucide-react";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background relative overflow-hidden">
      {/* Cinematic Background */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/[0.08] via-background to-accent/[0.08] animate-pulse-glow" />
        <div className="absolute top-[-20%] left-[-20%] w-[80%] h-[80%] rounded-full bg-primary/[0.05] blur-[120px]" />
        <div className="absolute bottom-[-20%] right-[-20%] w-[80%] h-[80%] rounded-full bg-accent/[0.05] blur-[120px]" />
      </div>

      <div className="text-center relative z-10 p-12 glass-panel rounded-[3rem] max-w-lg w-full mx-4 border border-border bg-card/40 backdrop-blur-3xl shadow-[0_32px_64px_-12px_rgba(0,0,0,0.2)]">
        <div className="w-24 h-24 rounded-[2.5rem] bg-rose-500/10 flex items-center justify-center mx-auto mb-8 border border-rose-500/20 shadow-inner">
          <AlertCircle className="h-12 w-12 text-rose-500" />
        </div>
        
        <h1 className="mb-4 text-9xl font-black text-foreground tracking-tighter opacity-20">404</h1>
        <h2 className="text-3xl font-black text-foreground tracking-tight uppercase mb-4">Page Introuvable</h2>
        <p className="mb-10 text-muted-foreground font-medium text-lg leading-relaxed">
          Désolé, la page que vous recherchez semble avoir été déplacée ou n'existe plus.
        </p>
        
        <Button 
          asChild
          className="h-14 px-10 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-lg shadow-xl shadow-primary/20 hover:shadow-primary/30 hover:-translate-y-1 transition-all duration-300"
        >
          <a href="/">
            <Home className="mr-3 h-6 w-6" />
            Retour à l'Accueil
          </a>
        </Button>
      </div>
    </div>
  );
};

export default NotFound;
