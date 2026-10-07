"use client";
import Navbar from "@/components/Navbar";
import { createClient } from "@/lib/supabase/client";


export default function SignIn() {
    async function signInWithDiscord() {
        const supabase = createClient();

        const { error } = await supabase.auth.signInWithOAuth({
            provider: "discord",
            options: {
                redirectTo: `${window.location.origin}/auth/callback`,
            },
        });

        if (error) {
            console.error(error);
        }
    }

    return (
        <>
            <Navbar />
            <main>
                <h2>KERN Terminal</h2>
                <p>
                    Your competitive programming HQ — team, Codeforces,
                    and Discord in one place.
                </p>

                <button onClick={signInWithDiscord}>
                    Sign in with Discord
                </button>
            </main>
        </>
    );
}