import { passwordReady, signedIn } from "@/lib/auth";
import App from "./App";
import Login from "./Login";
export const dynamic = "force-dynamic";
export default async function Page() {
  return (await signedIn()) ? <App /> : <Login ready={passwordReady()} />;
}
