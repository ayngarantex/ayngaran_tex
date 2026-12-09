'use client'

import {
  AtSymbolIcon,
  KeyIcon,
} from '@heroicons/react/24/outline';
import { ArrowRightIcon } from '@heroicons/react/20/solid';
import { Button, Input } from '@/app/ui/common';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function LoginForm() {
  const router = useRouter();
  const [userName, setUserName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError("");

    try {
      const jsonBody = JSON.stringify({
        UserName: userName,
        Password: password
      });

      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: jsonBody,
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Login failed");
        setIsSubmitting(false);
      } else {
        router.push('/admin/invoices');
        router.refresh();
      }
    } catch (err) {
      console.error(err);
      setError("An unexpected error occurred");
      setIsSubmitting(false);
    }
  };

  return (
    <form className="w-full max-w-[400px] space-y-3" onSubmit={handleLogin}>
      <div className="w-full rounded-2xl bg-white border border-slate-200/80 px-6 pb-6 pt-8 shadow-md">
        <h1 className="mb-3 text-2xl font-bold text-gray-900 text-center">
          Log In
        </h1>
        <p className="text-sm text-gray-500 mb-6 text-center">
          Please log in to continue
        </p>

        {error && (
          <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-600 border border-red-200">
            {error}
          </div>
        )}

        <div className="w-full space-y-4">
          <Input
            id="username"
            name="username"
            type="text"
            label="Username"
            placeholder="Enter your username"
            value={userName}
            required
            onChange={(e) => setUserName(e.target.value)}
            icon={<AtSymbolIcon className="h-[18px] w-[18px]" />}
          />

          <Input
            id="password"
            name="password"
            type="password"
            label="Password"
            placeholder="Enter password"
            value={password}
            required
            onChange={(e) => setPassword(e.target.value)}
            icon={<KeyIcon className="h-[18px] w-[18px]" />}
          />
        </div>

        <Button type="submit" loading={isSubmitting} className="mt-6 w-full">
          {isSubmitting ? 'Logging in...' : 'Log in'}
          <ArrowRightIcon className="h-5 w-5" />
        </Button>
      </div>
    </form>
  );
}