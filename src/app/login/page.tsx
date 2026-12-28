"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarDays, Loader2, Palette } from "lucide-react";
import { loginSchema, type LoginInput } from "@/modules/core/core.schemas";
import { apiRequest } from "@/lib/api/client";
import {
  ModeToggleButton,
  ThemePickerDialog,
} from "@/components/theme-switcher";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [themeOpen, setThemeOpen] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      await apiRequest("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          ...values,
          deviceName: "Web Browser",
        }),
      });
      router.push("/meals");
      router.refresh();
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "No se pudo iniciar sesión"
      );
    }
  };

  const fillDemoCredentials = () => {
    setValue("email", "demo@fulldaily.local", { shouldValidate: true });
    setValue("password", "Password123!", { shouldValidate: true });
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="fixed top-3 right-3 flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setThemeOpen(true)}
          aria-label="Elegir tema de color"
        >
          <Palette className="h-4 w-4" />
        </Button>
        <ModeToggleButton />
      </div>

      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
            <CalendarDays className="h-5 w-5" />
          </div>
          <CardTitle className="text-2xl font-semibold tracking-tight">
            Iniciar sesión en Full Daily
          </CardTitle>
          <CardDescription>
            Organiza tu calendario semanal de comidas, planes familiares y
            herramientas personales.
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <CardContent className="space-y-4">
            {serverError && (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {serverError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email">Correo electrónico</Label>
              <Input
                id="email"
                type="email"
                placeholder="correo@ejemplo.com"
                autoComplete="email"
                className="h-10"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-destructive">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Contraseña</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                autoComplete="current-password"
                className="h-10"
                {...register("password")}
              />
              {errors.password && (
                <p className="text-xs text-destructive">
                  {errors.password.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="h-10 w-full"
              disabled={isSubmitting}
            >
              {isSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Iniciar sesión
            </Button>

            {process.env.NODE_ENV !== "production" && (
              <div className="rounded-lg border bg-muted/60 p-3 text-xs text-muted-foreground">
                <div className="flex items-center justify-between gap-2">
                  <span>Cuenta demo precargada disponible</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={fillDemoCredentials}
                  >
                    Cargar demo
                  </Button>
                </div>
              </div>
            )}
          </CardContent>

          <CardFooter className="flex justify-center border-t pt-4 text-sm text-muted-foreground">
            <span>
              ¿Aún no tienes cuenta?{" "}
              <Link
                href="/register"
                className="font-medium text-primary hover:underline"
              >
                Crear cuenta
              </Link>
            </span>
          </CardFooter>
        </form>
      </Card>

      <ThemePickerDialog open={themeOpen} onOpenChange={setThemeOpen} />
    </main>
  );
}
