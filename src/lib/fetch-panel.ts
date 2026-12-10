"use client";

import { auth } from "@/lib/firebase";

export async function fetchPanel(input: string, init: RequestInit = {}): Promise<Response> {
  const usuario = auth.currentUser;
  const headers = new Headers(init.headers);
  if (usuario) {
    headers.set("Authorization", `Bearer ${await usuario.getIdToken()}`);
  }
  return fetch(input, { ...init, headers });
}

export async function jsonOError<T = any>(res: Response, porDefecto: string): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((json as any)?.error || porDefecto);
  return json as T;
}
