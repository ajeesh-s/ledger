"use client";

import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50/50">
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="w-full max-w-md p-8 shadow-2xl">
          <div className="flex flex-col items-center text-center space-y-2 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white font-extrabold text-2xl shadow-lg shadow-emerald-600/30">
              L
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Sign in to Ledger</h1>
            <p className="text-xs text-slate-500 font-medium">Enter your credentials to access your workspace</p>
          </div>

          <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Email Address</label>
              <Input id="login-email" type="email" placeholder="you@example.com" required />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Password</label>
              <Input id="login-password" type="password" placeholder="••••••••" required />
            </div>

            <Button id="login-submit" className="w-full h-11" type="submit">
              Sign In to Ledger
            </Button>

            <div className="text-center pt-2 text-xs font-semibold text-slate-500">
              Don't have an account?{" "}
              <Link href="/signup" className="text-emerald-600 hover:underline">
                Create one
              </Link>
            </div>
          </form>
        </Card>
      </motion.div>
    </div>
  );
}
