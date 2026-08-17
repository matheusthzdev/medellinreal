import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ShieldCheck, Mail, Lock, Phone, ArrowRight, Eye, EyeOff, Loader2, XCircle, KeyRound, Clock } from "lucide-react";
import { auth, db, logOut } from "../lib/firebase";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, updatePassword as fbUpdatePassword, signInAnonymously } from "firebase/auth";
import { collection, query, where, getDocs, doc, updateDoc, serverTimestamp, addDoc } from "firebase/firestore";

import { useNavigate } from "react-router-dom";
import { cn, formatPhone, openWhatsApp } from "@/src/lib/utils";
import { getAuthorizedCustomer, addCustomer, checkCustomerExistsByPhone, getCustomerByPhone, checkUsernameExists, getCustomerByUsername, updateCustomer } from "../services/userService";
import { checkInfluencerExists } from "../services/influencerService";
import { validateAccessKey, markKeyAsUsed } from "../services/accessKeyService";
import { useAuth } from "../context/AuthContext";

export function Login() {
  const [method, setMethod] = useState<"email" | "phone">("phone");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [registerPhone, setRegisterPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [isRequestMode, setIsRequestMode] = useState(true);
  const [name, setName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [instagram, setInstagram] = useState("");
  const [inviteCode, setInviteCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    return ref || sessionStorage.getItem('medellin_ref') || "";
  });
  const [isSettingUsername, setIsSettingUsername] = useState(false);
  const [pendingCustomer, setPendingCustomer] = useState<any>(null);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [isValidatingInsta, setIsValidatingInsta] = useState(false);
  const [isInstaVerified, setIsInstaVerified] = useState(false);
  const [requestSent, setRequestSent] = useState(false);
  const [requestedPhone, setRequestedPhone] = useState("");
  const [requestedEmail, setRequestedEmail] = useState("");
  const [requestedMethod, setRequestedMethod] = useState<"email" | "phone">("phone");
  const [whatsAppLink, setWhatsAppLink] = useState("");

  // Password reset flow states
  const [resetPhone, setResetPhone] = useState("");
  const [resetCustomerId, setResetCustomerId] = useState("");
  const [resetCustomerName, setResetCustomerName] = useState("");
  const [passwordResetApproved, setPasswordResetApproved] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);

  const navigate = useNavigate();
  const { user, isPending, isClient, isAdmin, isBlocked, isInactive, customerData } = useAuth();

  useEffect(() => {
    if (isClient || isAdmin) {
      navigate("/", { replace: true });
    }
  }, [isClient, isAdmin, navigate]);

  useEffect(() => {
    if (isPending) {
      setRequestSent(true);
    }
  }, [isPending]);

  useEffect(() => {
    if (isBlocked) {
      setError("Seu acesso está bloqueado.");
    }
  }, [isBlocked]);

  useEffect(() => {
    if (!instagram || instagram.trim().length === 0) {
      setIsValidatingInsta(false);
      setIsInstaVerified(false);
      return;
    }

    setIsValidatingInsta(true);
    setIsInstaVerified(false);

    const timer = setTimeout(() => {
      const cleanUser = instagram.replace('@', '').trim();

      // Validação Estrita de Formato do Instagram:
      // - Apenas letras, números, pontos e underscores.
      // - Max 30 caracteres.
      // - Não pode começar ou terminar com ponto.
      // - Não pode ter pontos consecutivos.
      const isValidFormat =
        cleanUser.length >= 2 &&
        cleanUser.length <= 30 &&
        /^[a-zA-Z0-9._]+$/.test(cleanUser) &&
        !cleanUser.startsWith('.') &&
        !cleanUser.endsWith('.') &&
        !cleanUser.includes('..');

      if (isValidFormat) {
        setIsValidatingInsta(false);
        setIsInstaVerified(true);
      } else {
        setIsValidatingInsta(false);
        setIsInstaVerified(false);
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [instagram]);



  const handleRequestAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    setSuccess("");

    if (!inviteCode.trim()) {
      setError("O código de convite é obrigatório para se cadastrar.");
      setIsLoading(false);
      return;
    }

    const effectivePhone = method === "phone" ? phone : registerPhone;

    if (!effectivePhone.trim()) {
      setError("O número de telefone/WhatsApp é obrigatório.");
      setIsLoading(false);
      return;
    }

    if (!name.trim().includes(" ")) {
      setError("Por favor, informe seu nome e sobrenome.");
      setIsLoading(false);
      return;
    }

    try {
      // Check if already exists by phone
      const existingByPhone = await getAuthorizedCustomer(effectivePhone);
      if (existingByPhone) {
        throw new Error("Este número já possui um cadastro ou solicitação.");
      }

      // Also check by email if email mode
      if (method === "email") {
        const existingEmail = await getAuthorizedCustomer(email);
        if (existingEmail) {
          throw new Error("Este e-mail já possui um cadastro ou solicitação.");
        }
      }

      let referrerType: "influencer" | "customer" | null = null;
      let referrerName = "";
      let referrerIdentity = "";
      let referrerUsername = "";
      let usedAccessKeyId: string | null = null;

      let cleanCode = inviteCode.split('?ref=')[1] || inviteCode.trim();
      if (cleanCode.includes('&')) cleanCode = cleanCode.split('&')[0];
      cleanCode = cleanCode.replace("@", "").trim().toLowerCase();

      const influencer = await checkInfluencerExists(cleanCode);

      if (influencer) {
        referrerType = "influencer";
        referrerName = influencer.name;
        referrerIdentity = influencer.instagram;
        referrerUsername = influencer.instagram;
      } else {
        // Try customer by username
        const referrer = await getCustomerByUsername(cleanCode);
        if (referrer) {
          referrerType = "customer";
          referrerName = referrer.name;
          referrerIdentity = referrer.username || referrer.phone || cleanCode;
          referrerUsername = referrer.username || "";
        }
      }

      let usedAccessKeyType: 'lead' | 'client' | null = null;

      let usedAccessKeyLoyaltyPoints = 0;

      // If no influencer or customer found, try temporary access key
      if (!referrerType) {
        const accessKey = await validateAccessKey(inviteCode.trim());
        if (accessKey) {
          referrerType = "customer";
          referrerName = accessKey.label || "Medellin Real";
          referrerIdentity = accessKey.key;
          referrerUsername = "admin_key";
          usedAccessKeyId = accessKey.id;
          usedAccessKeyType = accessKey.targetType || 'client';
          usedAccessKeyLoyaltyPoints = accessKey.loyaltyPoints || 0;
        }
      }

      if (!referrerType) {
        throw new Error("O código de indicação é inválido ou não existe. Você precisa de um link de quem já é cliente ou uma chave de acesso para se cadastrar.");
      }

      // Check if desired username is valid and unique
      if (newUsername.includes(" ")) {
        throw new Error("Seu username não pode conter espaços.");
      }

      const usernameLower = newUsername.trim().toLowerCase();
      if (!usernameLower) {
        throw new Error("Por favor, defina um username.");
      }

      const usernameTaken = await checkUsernameExists(usernameLower);
      if (usernameTaken) {
        throw new Error("Este username já está em uso por outro cliente.");
      }

      if (password.length < 6) {
        throw new Error("A senha deve ter no mínimo 6 caracteres.");
      }

      await addCustomer({
        name,
        username: usernameLower,
        instagram: instagram.trim(),
        email: method === "email" ? email : "",
        phone: effectivePhone,
        status: usedAccessKeyId ? "active" : "pending",
        type: usedAccessKeyId ? usedAccessKeyType || 'client' : 'client',
        referredBy: referrerUsername,
        referredByCode: inviteCode,
        referredByName: referrerName,
        referredByIdentity: referrerIdentity,
        referredByType: referrerType,
        loyaltyPoints: usedAccessKeyLoyaltyPoints,
        internalNotes: usedAccessKeyId ? `Aprovado Automaticamente via Chave: ${usedAccessKeyType}${usedAccessKeyLoyaltyPoints > 0 ? ` (Fidelidade: ${usedAccessKeyLoyaltyPoints} Tokens)` : ''}` : "Solicitado via Username de Indicação"
      });

      // Mark access key as used if it was a temp key
      if (usedAccessKeyId) {
        await markKeyAsUsed(usedAccessKeyId, name);
      }

      // Create Firebase Auth account immediately
      const loginIdentity = method === "email" ? email : `${effectivePhone}@medellinreal.com`;
      await createUserWithEmailAndPassword(auth, loginIdentity, password);

      if (usedAccessKeyId) {
        setSuccess(`Acesso Liberado! Sua chave de acesso foi validada e seu perfil foi aprovado automaticamente. Bem-vindo(a), ${name}!`);
      } else {
        setSuccess(`Solicitação enviada com sucesso! Identificamos a indicação de ${referrerName}. Em breve seu acesso será liberado.`);
      }

      // Redirect to WhatsApp to notify admin
      const adminPhone = "555196361194";
      const cleanReferrerUser = referrerUsername ? (referrerUsername.startsWith('@') ? referrerUsername.slice(1) : referrerUsername) : "";
      const displayReferrer = usedAccessKeyId ? "Medellin Real" : `${referrerName}${cleanReferrerUser ? ` (@${cleanReferrerUser})` : ''}`;

      const instaHandle = instagram.trim().startsWith('@') ? instagram.trim() : `@${instagram.trim()}`;
      // Usando sequências de escape para emojis para evitar erros de codificação no Windows
      const whatsMsg = `\u{1F48E} NOVA SOLICITAÇÃO DE ACESSO — MEDELLIN REAL

\u{1F464} Nome: ${name}
\u{1F4DE} Telefone: ${formatPhone(effectivePhone)}
\u{1F4F7} Instagram: ${instaHandle}
\u{1F464} Username: @${usernameLower}

\u{1F517} Indicado por: ${displayReferrer}
${usedAccessKeyId ? '\u{1F511} Via Chave de Acesso Temporária\n' : ''}
Os administradores irão analisar a sua solicitação cadastral e então, ela será aprovada ou recusada dentro de alguns instantes, por favor, aguarde.`;

      setWhatsAppLink(whatsMsg);
      // Use specialized helper for robust redirection (fixes "black screen" on mobile)
      openWhatsApp(adminPhone, whatsMsg);

      setRequestSent(true);
      setName("");
      setInviteCode("");
      setInstagram("");
      setPassword("");

      setName("");
      setInviteCode("");
      setInstagram("");
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Erro ao enviar solicitação.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    const loginIdentity = method === "email" ? email : `${phone}@medellinreal.com`;

    try {
      if (isRegisterMode) {
        // Check if authorized
        const customer = await getAuthorizedCustomer(method === "email" ? email : phone);
        if (!customer) {
          throw new Error("Seu acesso ainda não foi liberado pelo administrador.");
        }
        if (customer.status === "blocked") {
          throw new Error("Seu acesso foi bloqueado. Entre em contato com o suporte.");
        }

        // If legacy user has no username, we need to handle that AFTER auth success
        // But we check here first
        if (!customer.username && !isSettingUsername) {
          setPendingCustomer(customer);
          setIsSettingUsername(true);
          setIsLoading(false);
          return;
        }

        await createUserWithEmailAndPassword(auth, loginIdentity, password);
      } else {
        const customer = await getAuthorizedCustomer(method === "email" ? email : phone);
        if (!customer) {
          throw new Error("Seu acesso ainda não foi liberado ou você não possui cadastro.");
        }
        if (customer.status === "blocked") {
          throw new Error("Seu acesso está bloqueado.");
        }

        // Check if user has username before allowing full login
        if (!customer.username && !isSettingUsername) {
          setPendingCustomer(customer);
          setIsSettingUsername(true);
          setIsLoading(false);
          return;
        }

        try {
          await signInWithEmailAndPassword(auth, loginIdentity, password);
          // Successful login via Firebase Auth
          localStorage.removeItem("mdl_bypass_auth");
        } catch (authErr: any) {
          // CHECK FOR FIRESTORE PASSWORD FALLBACK (If Firebase Auth fails)
          const customer = await getAuthorizedCustomer(method === "email" ? email : phone);

          if (customer && customer.accessPassword === password) {
            // Store bypass flag for AuthContext
            localStorage.setItem("mdl_bypass_auth", customer.id);

            // Log in anonymously to get a session
            const { signInAnonymously } = await import("firebase/auth");
            await signInAnonymously(auth);
            navigate("/");
            return;
          }

          // If even fallback fails, throw the original error
          throw authErr;
        }
      }
      navigate("/");
    } catch (err: any) {
      console.error(err);
      if (err.code === "auth/user-not-found") {
        setError("Usuário não encontrado. Se for seu primeiro acesso, use a opção abaixo.");
      } else if (err.code === "auth/email-already-in-use") {
        setError("Este e-mail já possui cadastro (talvez você já tenha logado com o Google). Tente fazer login ou clique em 'Esqueci minha senha'.");
      } else if (err.code === "auth/wrong-password") {
        setError("Senha incorreta.");
      } else {
        setError(err.message || "Acesso negado. Verifique suas credenciais.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (method === "phone") {
      if (!phone) {
        setError("Por favor, digite seu WhatsApp primeiro para recuperar o acesso.");
        return;
      }

      setIsLoading(true);
      try {
        // Find the customer by phone in Firestore
        const q = query(collection(db, "customers"), where("phone", "==", phone));
        const snap = await getDocs(q);

        if (snap.empty) {
          setError("Número não encontrado. Verifique se digitou corretamente.");
          setIsLoading(false);
          return;
        }

        // Prioritize active account if multiple exist
        const activeDoc = snap.docs.find(d => d.data().status === "active");
        const customerDoc = activeDoc || snap.docs[0];
        const customerId = customerDoc.id;
        const customerName = customerDoc.data().name || "";

        // Go straight to the new password form — no admin approval needed
        setResetCustomerId(customerId);
        setResetPhone(phone);
        setResetCustomerName(customerName);
        setPasswordResetApproved(true);
        setPassword("");
        setError("");

      } catch (err: any) {
        setError("Erro ao iniciar redefinição: " + err.message);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (!email) {
      setError("Por favor, digite seu e-mail primeiro.");
      return;
    }
    setIsLoading(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setSuccess("Link de recuperação enviado para o seu e-mail!");
      setError("");
    } catch (err: any) {
      setError("Erro ao enviar e-mail: " + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError("A senha deve ter no mínimo 6 caracteres.");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const loginIdentity = method === "email"
        ? email
        : `${resetPhone}@medellinreal.com`;

      // 1. Try to create/update the Firebase Auth user
      try {
        await createUserWithEmailAndPassword(auth, loginIdentity, password);
      } catch (createErr: any) {
        if (createErr.code === "auth/email-already-in-use" || createErr.code === "auth/email-already-exists") {
          // Ensure we have an active Auth session so Firestore permissions pass
          if (!auth.currentUser) {
            await signInAnonymously(auth);
          }

          // If user already exists, we store the new password in Firestore as a fallback
          await updateDoc(doc(db, "customers", resetCustomerId), {
            accessPassword: password,
            lastPasswordResetAt: serverTimestamp(),
            passwordResetSeen: false,
            updatedAt: serverTimestamp()
          });

          // Safely log the password reset for admin visibility
          try {
            await addDoc(collection(db, "passwordResetLogs"), {
              customerId: resetCustomerId,
              customerName: resetCustomerName || "Cliente",
              phone: resetPhone,
              method: method,
              resetAt: serverTimestamp(),
              seen: false
            });
          } catch (logErr) {
            console.warn("Could not record password reset log:", logErr);
          }

          // AUTO LOGIN VIA BYPASS
          localStorage.setItem("mdl_bypass_auth", resetCustomerId);

          setPasswordChanged(true);
          setTimeout(() => {
            setPasswordResetApproved(false);
            setPasswordChanged(false);
            navigate("/");
          }, 2500);
          return;
        }
        throw createErr;
      }

      // If created successfully, clear old flags and set reset timestamp
      if (!auth.currentUser) {
        await signInAnonymously(auth);
      }

      await updateDoc(doc(db, "customers", resetCustomerId), {
        accessPassword: null,
        lastPasswordResetAt: serverTimestamp(),
        passwordResetSeen: false,
        updatedAt: serverTimestamp()
      });

      // Safely log the password reset for admin visibility
      try {
        await addDoc(collection(db, "passwordResetLogs"), {
          customerId: resetCustomerId,
          customerName: resetCustomerName || "Cliente",
          phone: resetPhone,
          method: method,
          resetAt: serverTimestamp(),
          seen: false
        });
      } catch (logErr) {
        console.warn("Could not record password reset log:", logErr);
      }

      setPasswordChanged(true);
      setTimeout(() => navigate("/"), 2500);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Erro ao definir nova senha.");
    } finally {
      setIsLoading(false);
    }
  };



  const handleCreateUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim() || newUsername.includes(" ")) {
      setError("Username inválido ou com espaços.");
      return;
    }
    const usernameLower = newUsername.trim().toLowerCase();

    setIsLoading(true);
    try {
      const taken = await checkUsernameExists(usernameLower);
      if (taken) throw new Error("Este username já está em uso.");

      await updateCustomer(pendingCustomer.id, { username: usernameLower });

      setSuccess("Username definido com sucesso! Agora você pode entrar.");
      setIsSettingUsername(false);
      setPendingCustomer(null);
      setNewUsername("");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    if (password.length < 6) {
      setError("A senha deve ter no mínimo 6 caracteres.");
      setIsLoading(false);
      return;
    }

    const loginIdentity = requestedMethod === "email"
      ? requestedEmail
      : `${requestedPhone}@medellinreal.com`;

    try {
      // Check if the request has been approved
      const customer = await getAuthorizedCustomer(requestedMethod === "email" ? requestedEmail : requestedPhone);

      if (!customer) {
        setError("Seu acesso ainda não foi liberado pelo administrador. Aguarde a aprovação e tente novamente.");
        setIsLoading(false);
        return;
      }

      if (customer.status === "blocked") {
        setError("Seu acesso foi bloqueado. Entre em contato com o suporte.");
        setIsLoading(false);
        return;
      }

      await createUserWithEmailAndPassword(auth, loginIdentity, password);
      navigate("/");
    } catch (err: any) {
      console.error(err);
      if (err.code === "auth/email-already-in-use") {
        setError("Você já possui uma senha cadastrada. Faça login normalmente.");
      } else {
        setError(err.message || "Erro ao cadastrar senha. Tente novamente.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestReactivation = async () => {
    if (!customerData) return;
    setIsLoading(true);
    setError("");
    try {
      await updateCustomer(customerData.id, { reactivationRequested: true });
      
      const whatsMsg = `Olá! Minha conta foi bloqueada por inatividade e gostaria de solicitar a reativação.\n\nNome: ${customerData.name}\nUsuário: ${customerData.username || "Não definido"}\nTelefone: ${customerData.phone || "Não definido"}`;
      openWhatsApp("555196361194", whatsMsg);
    } catch (err: any) {
      setError(err.message || "Erro ao solicitar reativação.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-start md:justify-center py-8 px-4 md:p-6 font-sans relative overflow-y-auto">
      {/* Background Accent */}
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-brand-orange/5 rounded-full blur-[150px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: "easeOut" }}
        className="w-full max-w-md relative z-10"
      >
        <div className="bg-white/[0.03] backdrop-blur-2xl border border-white/10 p-6 md:p-14 rounded-[2rem] md:rounded-[3rem] shadow-2xl relative overflow-hidden">
          {/* Header */}
          <div className="text-center mb-6 md:mb-10">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className={cn(
                "inline-flex items-center justify-center w-12 h-12 md:w-16 md:h-16 rounded-2xl md:rounded-3xl mb-4 md:mb-8 shadow-[0_0_40px_rgba(255,106,0,0.3)]",
                passwordChanged ? "bg-green-500" : isInactive ? "bg-amber-500/20 border border-amber-500/40" : passwordResetApproved ? "bg-brand-orange" : "bg-brand-orange"
              )}
            >
              {passwordChanged ? <ShieldCheck className="w-6 h-6 md:w-8 md:h-8 text-white" /> : isInactive ? <Clock className="w-6 h-6 md:w-8 md:h-8 text-amber-500" /> : passwordResetApproved ? <KeyRound className="w-6 h-6 md:w-8 md:h-8 text-white" /> : <ShieldCheck className="w-6 h-6 md:w-8 md:h-8 text-white" />}
            </motion.div>
            <h1 className="text-2xl md:text-4xl font-black text-white uppercase tracking-widest mb-2 md:mb-4">
              {passwordChanged ? "Senha Alterada!" : isInactive ? "Conta Inativa" : passwordResetApproved ? "Nova Senha" : requestSent ? "Cadastrar Senha" : isRequestMode ? "Solicitar Acesso" : "Acesso Exclusivo"}
            </h1>
            <p className="text-white/40 text-[9px] md:text-[10px] uppercase tracking-[0.3em] font-medium italic mb-4 md:mb-8">
              {passwordChanged ? "Sua senha foi redefinida com sucesso" : isInactive ? "Sua conta foi bloqueada por inatividade" : passwordResetApproved ? "Crie sua nova senha de acesso" : requestSent ? "Defina sua senha de acesso" : isRequestMode ? "Envie seus dados para análise" : "Catálogo Privado • Medellin Real"}
            </p>
          </div>

          {/* === INACTIVE ACCOUNT / REACTIVATION FLOW === */}
          {isInactive ? (
            <motion.div
              className="text-center space-y-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="space-y-4">
                <p className="text-white/50 text-xs leading-relaxed max-w-[280px] mx-auto">
                  Sua conta está bloqueada por inatividade. Clique no botão abaixo para solicitar a reativação.
                </p>
              </div>

              {customerData?.reactivationRequested ? (
                <div className="p-6 bg-amber-500/10 border border-amber-500/20 rounded-2xl space-y-3">
                  <p className="text-[10px] uppercase tracking-widest text-amber-400 font-black">
                    ⏳ Reativação solicitada
                  </p>
                  <p className="text-[10px] text-white/60 leading-relaxed">
                    Sua solicitação de reativação já foi enviada. O administrador irá analisar os seus dados e, liberar o seu acesso no painel de controle.
                  </p>
                </div>
              ) : (
                <button
                  onClick={handleRequestReactivation}
                  disabled={isLoading}
                  className="w-full group relative px-8 py-5 bg-brand-orange text-white overflow-hidden transition-all hover:bg-brand-orange/80 shadow-[0_0_40px_rgba(255,106,0,0.4)] rounded-2xl flex items-center justify-center gap-4 disabled:opacity-50"
                >
                  {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                    <>
                      <Phone className="w-4 h-4" />
                      <span className="text-[11px] font-black uppercase tracking-[0.4em]">Solicitar Reativação</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => logOut()}
                className="w-full text-[9px] uppercase tracking-widest text-white/20 hover:text-white transition-colors mt-4 block"
              >
                Entrar com outra conta
              </button>
            </motion.div>
          ) : false ? (
            null /* removed old waiting-for-approval screen */
          ) : passwordChanged ? (
            <motion.div
              className="text-center space-y-6"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            >
              <div className="inline-flex items-center justify-center w-24 h-24 bg-green-500/15 rounded-full border-2 border-green-500/40 shadow-[0_0_60px_rgba(34,197,94,0.2)]">
                <ShieldCheck className="w-12 h-12 text-green-400" />
              </div>
              <div className="space-y-3">
                <h3 className="text-white font-black uppercase text-xl tracking-widest">Senha Alterada!</h3>
                <p className="text-white/50 text-xs leading-relaxed max-w-[260px] mx-auto">
                  Sua senha foi redefinida com sucesso. Você já está sendo redirecionado para o catálogo.
                </p>
              </div>
              <div className="p-5 bg-green-500/10 border border-green-500/20 rounded-2xl">
                <p className="text-[10px] uppercase tracking-widest text-green-400 font-black text-center">
                  ✅ Acesso liberado com nova senha
                </p>
              </div>
              <div className="flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 text-white/30 animate-spin" />
                <span className="text-[9px] uppercase tracking-widest text-white/20">Redirecionando...</span>
              </div>
            </motion.div>

          /* === PASSWORD RESET APPROVED: NEW PASSWORD FORM === */
          ) : passwordResetApproved ? (
            <motion.form
              onSubmit={handleSetNewPassword}
              className="space-y-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="p-5 bg-brand-orange/10 border border-brand-orange/30 rounded-2xl mb-2">
                <p className="text-[10px] uppercase tracking-widest text-brand-orange font-black text-center">
                  🔑 Redefinição de Senha
                </p>
                <p className="text-white/50 text-[9px] text-center mt-1">Crie uma nova senha para continuar</p>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-[0.3em] text-brand-orange font-black ml-4">Sua Nova Senha</label>
                <div className="relative group/input">
                  <div className="absolute left-5 top-1/2 -translate-y-1/2 text-brand-orange/50 group-focus-within/input:text-brand-orange transition-colors">
                    <Lock className="w-5 h-5" />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    placeholder="Mínimo 6 caracteres"
                    autoFocus
                    className="w-full bg-brand-orange/5 border border-brand-orange/40 rounded-2xl pl-14 pr-14 py-5 outline-none focus:border-brand-orange focus:bg-brand-orange/10 transition-all text-white font-light tracking-wide placeholder:text-brand-orange/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-brand-orange/30 hover:text-brand-orange transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <AnimatePresence>
                {error && (
                  <motion.p
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="text-red-500 text-xs font-bold uppercase tracking-widest text-center"
                  >
                    {error}
                  </motion.p>
                )}
              </AnimatePresence>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full group relative px-8 py-5 bg-brand-orange text-white overflow-hidden transition-all hover:bg-brand-orange/80 shadow-[0_0_40px_rgba(255,106,0,0.4)] rounded-2xl flex items-center justify-center gap-4 disabled:opacity-50"
              >
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                  <>
                    <span className="text-[11px] font-black uppercase tracking-[0.4em]">Salvar Nova Senha</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-2 transition-transform" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPasswordResetApproved(false);
                  setResetCustomerId("");
                  setResetPhone("");
                  setError("");
                  setWhatsAppLink("");
                }}
                className="w-full text-[9px] uppercase tracking-widest text-white/20 hover:text-white transition-colors"
              >
                Cancelar e voltar ao login
              </button>
            </motion.form>

          ) : (
            <>{/* normal card content below */}</>
          )}

          {/* Normal content — only shown when not in reset flow */}
          {!passwordResetApproved && !passwordChanged && !isInactive && (<>



            {/* Toggle Method */}
            {!requestSent && (
              <div className="flex bg-white/[0.03] border border-white/5 p-1 rounded-2xl mb-8">
                <button
                  onClick={() => setMethod("email")}
                  className={cn(
                    "flex-1 py-3 rounded-xl text-[9px] uppercase tracking-widest font-black transition-all",
                    method === "email" ? "bg-white text-black" : "text-white/30 hover:text-white"
                  )}
                >
                  E-mail
                </button>
                <button
                  onClick={() => setMethod("phone")}
                  className={cn(
                    "flex-1 py-3 rounded-xl text-[9px] uppercase tracking-widest font-black transition-all",
                    method === "phone" ? "bg-white text-black" : "text-white/30 hover:text-white"
                  )}
                >
                  WhatsApp
                </button>
              </div>
            )}

            {/* Request Form */}
            {isRequestMode ? (
              requestSent ? (
                /* Password Creation Form - shown after request sent */
                <motion.div
                  className="text-center space-y-6"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <div className="inline-flex items-center justify-center w-20 h-20 bg-brand-orange/10 rounded-full mb-4 border border-brand-orange/20">
                    <Loader2 className="w-10 h-10 text-brand-orange animate-spin" />
                  </div>
                  <div>
                    <h3 className="text-white font-black uppercase text-lg tracking-widest mb-4">Aguardando Aprovação</h3>
                    <p className="text-white/40 text-xs leading-relaxed max-w-[280px] mx-auto">
                      Sua solicitação e sua conta foram criadas com sucesso. Agora, o administrador precisa validar seus dados para liberar seu acesso ao catálogo.
                    </p>
                  </div>

                  <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 space-y-4">
                    <p className="text-[10px] uppercase tracking-widest text-brand-orange font-black">Próximos Passos</p>
                    <ul className="text-left space-y-3">
                      <li className="flex items-start gap-3 text-[10px] text-white/60">
                        <div className="w-1.5 h-1.5 rounded-full bg-brand-orange mt-1 flex-shrink-0" />
                        <span>O administrador revisará seu Instagram e indicação</span>
                      </li>
                      <li className="flex items-start gap-3 text-[10px] text-white/60">
                        <div className="w-1.5 h-1.5 rounded-full bg-brand-orange mt-1 flex-shrink-0" />
                        <span>Você receberá uma notificação quando for aprovado</span>
                      </li>
                    </ul>
                  </div>

                  {whatsAppLink && (
                    <button
                      onClick={() => openWhatsApp("555196361194", whatsAppLink)}
                      className="w-full py-5 bg-brand-orange text-white rounded-2xl text-[11px] font-black uppercase tracking-[0.3em] hover:bg-brand-orange/80 transition-all shadow-[0_0_40px_rgba(255,106,0,0.3)] flex items-center justify-center gap-3"
                    >
                      <Phone className="w-4 h-4" />
                      Concluir no WhatsApp
                    </button>
                  )}

                  <button
                    onClick={() => window.location.reload()}
                    className="w-full py-5 bg-white/5 text-white/40 rounded-2xl text-[11px] font-black uppercase tracking-[0.3em] hover:bg-white/10 transition-all"
                  >
                    Verificar Status
                  </button>
                </motion.div>
              ) : (
                <form onSubmit={handleRequestAccess} className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-[0.3em] text-white/40 ml-4">Nome Completo</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      placeholder="Seu nome completo"
                      className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-6 py-5 outline-none focus:border-brand-orange focus:bg-white/[0.05] transition-all text-white font-light tracking-wide placeholder:text-white/10"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-[0.3em] text-white/40 ml-4">Identificação ({method === "email" ? "E-mail" : "WhatsApp"})</label>
                    <div className="relative group/input">
                      <div className="absolute left-5 top-1/2 -translate-y-1/2 text-white/20 group-focus-within/input:text-brand-orange transition-colors">
                        {method === "email" ? <Mail className="w-5 h-5" /> : <Phone className="w-5 h-5" />}
                      </div>
                      {method === "email" ? (
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                          placeholder="exemplo@email.com"
                          className="w-full bg-white/[0.03] border border-white/10 rounded-2xl pl-14 pr-6 py-5 outline-none focus:border-brand-orange focus:bg-white/[0.05] transition-all text-white font-light tracking-wide placeholder:text-white/10"
                        />
                      ) : (
                        <input
                          type="tel"
                          value={formatPhone(phone)}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
                          required
                          placeholder="(00) 00000-0000"
                          className="w-full bg-white/[0.03] border border-white/10 rounded-2xl pl-14 pr-6 py-5 outline-none focus:border-brand-orange focus:bg-white/[0.05] transition-all text-white font-light tracking-wide placeholder:text-white/10"
                        />
                      )}
                    </div>
                  </div>

                  {/* Mandatory Phone for Request - Only show if method is email, because if method is phone, we already have the identification field above */}
                  {method === "email" && (
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase tracking-[0.3em] text-brand-orange font-black ml-4">WhatsApp / Celular <span className="text-red-400">*</span></label>
                      <div className="relative group/input">
                        <div className="absolute left-5 top-1/2 -translate-y-1/2 text-white/20 group-focus-within/input:text-brand-orange transition-colors">
                          <Phone className="w-5 h-5" />
                        </div>
                        <input
                          type="tel"
                          value={formatPhone(registerPhone)}
                          onChange={(e) => setRegisterPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
                          required
                          placeholder="(00) 00000-0000"
                          className="w-full bg-brand-orange/5 border border-brand-orange/30 rounded-2xl pl-14 pr-6 py-5 outline-none focus:border-brand-orange focus:bg-brand-orange/10 transition-all text-white font-light tracking-wide placeholder:text-brand-orange/30"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-[0.3em] text-white/40 ml-4">Seu Username Único</label>
                    <input
                      type="text"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      required
                      placeholder="ex: matheus_real"
                      className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-6 py-5 outline-none focus:border-brand-orange focus:bg-white/[0.05] transition-all text-white font-black tracking-wide placeholder:text-white/10"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-[0.3em] text-white/40 ml-4">Seu @ do instagram</label>
                    <div className="relative group/input">
                      <input
                        type="text"
                        value={instagram}
                        onChange={(e) => setInstagram(e.target.value)}
                        required
                        placeholder="@seuinstagram"
                        className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-6 py-5 outline-none focus:border-brand-orange focus:bg-white/[0.05] transition-all text-white font-black tracking-wide placeholder:text-white/10"
                      />
                      <AnimatePresence mode="wait">
                        {isValidatingInsta && (
                          <motion.div
                            key="validating"
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            className="absolute right-6 top-1/2 -translate-y-1/2 flex items-center gap-2"
                          >
                            <span className="text-[8px] uppercase tracking-widest text-brand-orange font-black animate-pulse">validando</span>
                            <Loader2 className="w-3 h-3 text-brand-orange animate-spin" />
                          </motion.div>
                        )}
                        {isInstaVerified && !isValidatingInsta && (
                          <motion.div
                            key="verified"
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="absolute right-6 top-1/2 -translate-y-1/2 flex items-center gap-2 bg-green-500/10 px-3 py-1.5 rounded-full border border-green-500/20"
                          >
                            <span className="text-[8px] uppercase tracking-widest text-green-500 font-black">perfil ativo</span>
                            <ShieldCheck className="w-3 h-3 text-green-500" />
                          </motion.div>
                        )}
                        {!isInstaVerified && !isValidatingInsta && instagram.length >= 3 && (
                          <motion.div
                            key="invalid"
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="absolute right-6 top-1/2 -translate-y-1/2 flex items-center gap-2 bg-red-500/10 px-3 py-1.5 rounded-full border border-red-500/20"
                          >
                            <span className="text-[8px] uppercase tracking-widest text-red-500 font-black">não encontrado</span>
                            <XCircle className="w-3 h-3 text-red-500" />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-[0.3em] text-white/40 ml-4">Crie sua Senha</label>
                    <div className="relative group/input">
                      <div className="absolute left-5 top-1/2 -translate-y-1/2 text-white/20 group-focus-within/input:text-brand-orange transition-colors">
                        <Lock className="w-5 h-5" />
                      </div>
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={6}
                        placeholder="Mínimo 6 caracteres"
                        className="w-full bg-white/[0.03] border border-white/10 rounded-2xl pl-14 pr-14 py-5 outline-none focus:border-brand-orange focus:bg-white/[0.05] transition-all text-white font-light tracking-wide placeholder:text-white/10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-5 top-1/2 -translate-y-1/2 text-white/20 hover:text-white transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[11px] uppercase tracking-[0.2em] text-brand-orange font-bold leading-relaxed">
                      Através de qual indicação chegaste <br />
                      em nosso contato?
                    </label>
                    <input
                      type="text"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      required
                      placeholder="Username de quem te mandou o link"
                      className="w-full bg-brand-orange/5 border border-brand-orange/30 rounded-2xl px-6 py-5 outline-none focus:border-brand-orange focus:bg-brand-orange/10 transition-all text-white font-black tracking-wide placeholder:text-brand-orange/30 placeholder:font-light"
                    />
                  </div>

                  <AnimatePresence>
                    {error && (
                      <motion.p
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="text-red-500 text-xs font-bold uppercase tracking-widest text-center"
                      >
                        {error}
                      </motion.p>
                    )}
                    {success && (
                      <motion.p
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="text-green-500 text-[10px] font-bold uppercase tracking-[0.2em] text-center leading-relaxed"
                      >
                        {success}
                      </motion.p>
                    )}
                  </AnimatePresence>

                  {!success && (
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full group relative px-8 py-5 bg-white text-black overflow-hidden transition-all hover:bg-brand-orange hover:text-white shadow-[0_0_40px_rgba(255,106,0,0.2)] rounded-2xl flex items-center justify-center gap-4 disabled:opacity-50"
                    >
                      {isLoading ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <>
                          <span className="text-[11px] font-black uppercase tracking-[0.4em]">Enviar Solicitação</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-2 transition-transform" />
                        </>
                      )}
                    </button>
                  )}
                </form>
              )
            ) : (
              /* Login Form Area */
              <>
                {isSettingUsername ? (
                  <form onSubmit={handleCreateUsername} className="space-y-6">
                    <div className="text-center mb-6">
                      <h3 className="text-white font-black uppercase text-xs tracking-widest">Defina seu Username</h3>
                      <p className="text-white/30 text-[9px] mt-2">Você ainda não possui um username único. Defina um agora para continuar.</p>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase tracking-[0.3em] text-white/40 ml-4">Username</label>
                      <input
                        type="text"
                        value={newUsername}
                        onChange={(e) => setNewUsername(e.target.value)}
                        required
                        placeholder="ex: matheus123"
                        className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-6 py-5 outline-none focus:border-brand-orange focus:bg-white/[0.05] transition-all text-white font-black tracking-wide placeholder:text-white/10"
                      />
                    </div>

                    <AnimatePresence>
                      {error && (
                        <motion.p className="text-red-500 text-xs font-bold uppercase tracking-widest text-center">{error}</motion.p>
                      )}
                    </AnimatePresence>

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full group relative px-8 py-5 bg-brand-orange text-white overflow-hidden transition-all shadow-[0_0_40px_rgba(255,106,0,0.2)] rounded-2xl flex items-center justify-center gap-4 disabled:opacity-50"
                    >
                      {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <span className="text-[11px] font-black uppercase tracking-[0.4em]">Salvar Username</span>}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsSettingUsername(false);
                        setPendingCustomer(null);
                        setError("");
                      }}
                      className="w-full text-[9px] uppercase tracking-widest text-white/20 hover:text-white transition-colors"
                    >
                      Cancelar
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleLogin} className="space-y-6">
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase tracking-[0.3em] text-white/40 ml-4">Identificação</label>
                      <div className="relative group/input">
                        <div className="absolute left-5 top-1/2 -translate-y-1/2 text-white/20 group-focus-within/input:text-brand-orange transition-colors">
                          {method === "email" ? <Mail className="w-5 h-5" /> : <Phone className="w-5 h-5" />}
                        </div>
                        {method === "email" ? (
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            placeholder="exemplo@email.com"
                            className="w-full bg-white/[0.03] border border-white/10 rounded-2xl pl-14 pr-6 py-5 outline-none focus:border-brand-orange focus:bg-white/[0.05] transition-all text-white font-light tracking-wide placeholder:text-white/10"
                          />
                        ) : (
                          <input
                            type="tel"
                            value={formatPhone(phone)}
                            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
                            required
                            placeholder="(00) 00000-0000"
                            className="w-full bg-white/[0.03] border border-white/10 rounded-2xl pl-14 pr-6 py-5 outline-none focus:border-brand-orange focus:bg-white/[0.05] transition-all text-white font-light tracking-wide placeholder:text-white/10"
                          />
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] uppercase tracking-[0.3em] text-white/40 ml-4">Senha</label>
                      <div className="relative group/input">
                        <div className="absolute left-5 top-1/2 -translate-y-1/2 text-white/20 group-focus-within/input:text-brand-orange transition-colors">
                          <Lock className="w-5 h-5" />
                        </div>
                        <input
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          placeholder="••••••••"
                          className="w-full bg-white/[0.03] border border-white/10 rounded-2xl pl-14 pr-14 py-5 outline-none focus:border-brand-orange focus:bg-white/[0.05] transition-all text-white font-light tracking-wide placeholder:text-white/10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-5 top-1/2 -translate-y-1/2 text-white/20 hover:text-white transition-colors"
                        >
                          {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                      </div>
                      {!isRegisterMode && (
                        <div className="flex justify-end px-2">
                          <button
                            type="button"
                            onClick={handleForgotPassword}
                            className="text-[10px] uppercase tracking-widest text-white/30 hover:text-brand-orange transition-colors font-bold"
                          >
                            Esqueci minha senha
                          </button>
                        </div>
                      )}
                    </div>

                    <AnimatePresence>
                      {error && (
                        <motion.p
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="text-red-500 text-xs font-bold uppercase tracking-widest text-center"
                        >
                          {error}
                        </motion.p>
                      )}
                    </AnimatePresence>

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full group relative px-8 py-5 bg-white text-black overflow-hidden transition-all hover:bg-brand-orange hover:text-white shadow-[0_0_40px_rgba(255,106,0,0.2)] rounded-2xl flex items-center justify-center gap-4 disabled:opacity-50"
                    >
                      {isLoading ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <>
                          <span className="text-[11px] font-black uppercase tracking-[0.4em]">
                            {isRegisterMode ? "Definir Senha e Entrar" : "Entrar No Catálogo"}
                          </span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-2 transition-transform" />
                        </>
                      )}
                    </button>
                  </form>
                )}
              </>
            )}

            <div className="mt-8 text-center flex flex-col gap-4">
              {!isRequestMode ? (
                <>
                  {!isRegisterMode ? (
                    <>
                      <button
                        onClick={() => setIsRegisterMode(true)}
                        className="text-[10px] uppercase tracking-[0.2em] text-white/40 hover:text-brand-orange transition-colors"
                        type="button"
                      >
                        Primeiro acesso? <span className="text-white font-black">Crie sua senha</span>
                      </button>
                      <button
                        onClick={() => setIsRequestMode(true)}
                        className="text-[10px] uppercase tracking-[0.2em] text-white/40 hover:text-brand-orange transition-colors"
                        type="button"
                      >
                        Ainda não é cliente? <span className="text-brand-orange font-black">Solicitar Acesso</span>
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setIsRegisterMode(false)}
                      className="text-[10px] uppercase tracking-[0.2em] text-white/40 hover:text-brand-orange transition-colors"
                      type="button"
                    >
                      Já possui cadastro? <span className="text-white font-black">Fazer Login</span>
                    </button>
                  )}
                </>
              ) : (
                !requestSent && (
                  <button
                    onClick={() => { setIsRequestMode(false); setRequestSent(false); }}
                    className="text-[10px] uppercase tracking-[0.2em] text-white/40 hover:text-brand-orange transition-colors"
                    type="button"
                  >
                    Já é cliente? <span className="text-white font-black">Fazer Login</span>
                  </button>
                )
              )}

              <p className="text-white/10 text-[8px] uppercase tracking-widest font-bold mt-4">
                Proteção de dados Medellín Real
              </p>
            </div>
          </>)} {/* end of !resetRequestSent && !passwordResetApproved */}
        </div>

        {/* Home Back */}
        <button
          onClick={() => navigate("/")}
          className="mt-8 text-white/20 text-[9px] uppercase tracking-[0.5em] font-black hover:text-white transition-colors block mx-auto py-2"
        >
          Voltar para Home
        </button>
      </motion.div>
    </div>
  );
}
