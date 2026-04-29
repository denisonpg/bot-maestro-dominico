'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getEnvUrl } from '@/lib/env';

export default function AuthCallback() {
  const router = useRouter();

  useEffect(() => {
    const handleAuth = async () => {
      const { data: { session }, error } = await supabase.auth.getSession();
      
      if (session?.user) {
        // Crear o actualizar usuario en nuestra tabla
        await fetch(`${getEnvUrl('NEXT_PUBLIC_API_URL')}/api/auth/sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: session.user.id,
            email: session.user.email,
            nombre: session.user.user_metadata?.full_name || session.user.email?.split('@')[0],
          }),
        });
      }
      
      router.push('/');
    };

    handleAuth();
  }, [router]);

  return (
    <div className="min-h-screen bg-pintin-dark flex items-center justify-center">
      <p className="text-white/60">Procesando sesión...</p>
    </div>
  );
}
