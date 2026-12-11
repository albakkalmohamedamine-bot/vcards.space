'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getCards, getCardsByOwnerEmail, assignCardOwnerEmail, transferOwnerEmail } from '@/lib/storage';
import { getUserRole, signOut, generateTempPassword, AUTH_DISABLED_FOR_DEVELOPMENT, UserRole } from '@/lib/auth';
import {
  fetchClientAccounts,
  createClientAccount,
  resetClientTempPassword,
  updateClientAccountEmail,
  buildClientLoginWhatsAppMessage,
  ClientAccountSummary,
} from '@/lib/clientAccounts';
import { ForcePasswordChangeScreen } from '@/components/ForcePasswordChangeScreen';
import { BusinessCard } from '@/lib/types';
import { motion } from 'motion/react';
import {
  Plus,
  ArrowUpRight,
  BookOpen,
  Search,
  X,
  Copy,
  Check,
  LogOut,
  BarChart3,
  Users,
  Mail,
  RefreshCw,
  AlertCircle,
  UserCheck,
  Layers,
  Edit,
  KeyRound,
  UserPlus,
  Clock,
  CheckCircle2,
  MessageCircle,
} from 'lucide-react';
import { AdminAnalyticsDashboard } from '@/components/AdminAnalyticsDashboard';

type ModalState =
  | { mode: 'assign'; slug: string; cardName: string; currentEmail: string }
  | { mode: 'transfer'; oldEmail: string; cardCount: number }
  | { mode: 'create_client' }
  | { mode: 'reset_password'; email: string; isNewLogin?: boolean }
  | null;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getLayoutLabel(layout?: string): string {
  switch (layout) {
    case 'business':
      return 'Business';
    case 'design3':
      return 'Design 3';
    case 'design2':
      return 'Design 2';
    default:
      return 'Design 1';
  }
}

export default function Home() {
  const router = useRouter();
  const [cards, setCards] = useState<BusinessCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [clientSearchQuery, setClientSearchQuery] = useState('');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userRole, setUserRole] = useState<UserRole>(null);
  const [userEmail, setUserEmail] = useState('');
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [activeTab, setActiveTab] = useState<'cards' | 'clients' | 'analytics'>('cards');
  const [clientAccounts, setClientAccounts] = useState<ClientAccountSummary[]>([]);
  const [clientAccountsError, setClientAccountsError] = useState<string | null>(null);

  // Client Account & Ownership Modal state
  const [gmailModal, setGmailModal] = useState<ModalState>(null);
  const [modalEmailInput, setModalEmailInput] = useState('');
  const [modalPasswordInput, setModalPasswordInput] = useState('');
  const [modalUnassign, setModalUnassign] = useState(false);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [createdCredentials, setCreatedCredentials] = useState<{
    email: string;
    tempPassword: string;
    isReset?: boolean;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08,
        delayChildren: 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 16 },
    show: {
      opacity: 1,
      y: 0,
      transition: {
        type: 'spring' as const,
        stiffness: 100,
        damping: 15,
      },
    },
  };

  useEffect(() => {
    let isMounted = true;

    async function checkAuthAndLoad() {
      const { user, role, email, mustChangePassword: requiresPasswordUpdate } = await getUserRole();
      if (!user || !role) {
        router.replace('/login');
        return;
      }

      if (!isMounted) return;
      setIsLoggedIn(true);
      setUserRole(role);
      setUserEmail(email);
      setMustChangePassword(requiresPasswordUpdate);

      if (role === 'admin') {
        const [loadedCards, accountsRes] = await Promise.all([
          getCards(),
          fetchClientAccounts(),
        ]);
        if (!isMounted) return;
        setCards(loadedCards);
        setClientAccounts(accountsRes.clients);
        setClientAccountsError(accountsRes.error || null);
      } else if (!requiresPasswordUpdate) {
        const loadedCards = await getCardsByOwnerEmail(email);
        if (!isMounted) return;
        setCards(loadedCards);
      }

      setLoading(false);
    }

    checkAuthAndLoad();

    return () => {
      isMounted = false;
    };
  }, [router]);

  const handleCopyLink = (slug: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const url = `${window.location.origin}/card/${slug}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedSlug(slug);
    setTimeout(() => {
      setCopiedSlug(null);
    }, 2000);
  };

  const filteredCards = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return cards;
    return cards.filter(
      (card) =>
        card.name.toLowerCase().includes(query) ||
        card.slug.toLowerCase().includes(query) ||
        (card.tagline && card.tagline.toLowerCase().includes(query)) ||
        (card.owner_email && card.owner_email.toLowerCase().includes(query))
    );
  }, [cards, searchQuery]);

  const { clientsList, unassignedCards, assignedCount, allClientEmails } = useMemo(() => {
    const accountMap = new Map<string, ClientAccountSummary>();
    clientAccounts.forEach((acc) => {
      accountMap.set(acc.email.trim().toLowerCase(), acc);
    });

    const cardMap = new Map<string, BusinessCard[]>();
    const unassigned: BusinessCard[] = [];

    cards.forEach((card) => {
      const email = (card.owner_email || '').trim().toLowerCase();
      if (email) {
        const list = cardMap.get(email) || [];
        list.push(card);
        cardMap.set(email, list);
      } else {
        unassigned.push(card);
      }
    });

    const emailSet = new Set<string>([
      ...Array.from(accountMap.keys()),
      ...Array.from(cardMap.keys()),
    ]);

    const grouped = Array.from(emailSet)
      .map((email) => {
        const account = accountMap.get(email);
        const clientCards = cardMap.get(email) || [];
        return {
          email,
          cards: clientCards,
          hasAuthAccount: Boolean(account),
          mustChangePassword: account?.mustChangePassword ?? false,
        };
      })
      .sort((a, b) => {
        if (b.cards.length !== a.cards.length) {
          return b.cards.length - a.cards.length;
        }
        return a.email.localeCompare(b.email);
      });

    return {
      clientsList: grouped,
      unassignedCards: unassigned,
      assignedCount: cards.length - unassigned.length,
      allClientEmails: grouped.map((g) => g.email),
    };
  }, [cards, clientAccounts]);

  const filteredClients = useMemo(() => {
    const q = clientSearchQuery.toLowerCase().trim();
    if (!q) return clientsList;
    return clientsList.filter(
      (client) =>
        client.email.toLowerCase().includes(q) ||
        client.cards.some(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.slug.toLowerCase().includes(q)
        )
    );
  }, [clientsList, clientSearchQuery]);

  const filteredUnassignedCards = useMemo(() => {
    const q = clientSearchQuery.toLowerCase().trim();
    if (!q) return unassignedCards;
    return unassignedCards.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q)
    );
  }, [unassignedCards, clientSearchQuery]);

  const resetModalState = () => {
    setModalEmailInput('');
    setModalPasswordInput('');
    setModalUnassign(false);
    setModalError('');
    setCreatedCredentials(null);
    setCopiedCreds(false);
  };

  const openAssignModal = (card: BusinessCard, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    resetModalState();
    setGmailModal({
      mode: 'assign',
      slug: card.slug,
      cardName: card.name,
      currentEmail: (card.owner_email || '').trim().toLowerCase(),
    });
    setModalEmailInput((card.owner_email || '').trim().toLowerCase());
  };

  const openTransferModal = (oldEmail: string, cardCount: number) => {
    resetModalState();
    setGmailModal({
      mode: 'transfer',
      oldEmail,
      cardCount,
    });
  };

  const openCreateClientModal = () => {
    resetModalState();
    setModalPasswordInput(generateTempPassword(10));
    setGmailModal({ mode: 'create_client' });
  };

  const openResetPasswordModal = (email: string, hasAuthAccount: boolean) => {
    resetModalState();
    setModalEmailInput(email);
    setModalPasswordInput(generateTempPassword(10));
    setGmailModal({
      mode: 'reset_password',
      email,
      isNewLogin: !hasAuthAccount,
    });
  };

  const closeGmailModal = () => {
    if (modalSubmitting) return;
    setGmailModal(null);
    resetModalState();
  };

  const handleCopyCredentialsMessage = () => {
    if (!createdCredentials) return;
    const msg = buildClientLoginWhatsAppMessage(
      createdCredentials.email,
      createdCredentials.tempPassword
    );
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(msg);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = msg;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedCreds(true);
    setTimeout(() => setCopiedCreds(false), 2500);
  };

  const handleSaveGmailModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gmailModal) return;

    if (gmailModal.mode === 'create_client' || gmailModal.mode === 'reset_password') {
      const targetEmail = (
        gmailModal.mode === 'reset_password' ? gmailModal.email : modalEmailInput
      )
        .trim()
        .toLowerCase();

      if (!targetEmail || !EMAIL_REGEX.test(targetEmail) || targetEmail.length > 150) {
        setModalError('Please enter a valid client email address.');
        return;
      }

      if (modalPasswordInput.length < 8 || modalPasswordInput.length > 128) {
        setModalError('Temporary password must be at least 8 characters long.');
        return;
      }

      setModalSubmitting(true);
      setModalError('');

      try {
        const res =
          gmailModal.mode === 'create_client'
            ? await createClientAccount(targetEmail, modalPasswordInput)
            : await resetClientTempPassword(targetEmail, modalPasswordInput);

        if (!res.success) {
          setModalError(res.error || 'Could not save client credentials.');
          setModalSubmitting(false);
          return;
        }

        const accountsRes = await fetchClientAccounts();
        setClientAccounts(accountsRes.clients);
        setClientAccountsError(accountsRes.error || null);

        setCreatedCredentials({
          email: targetEmail,
          tempPassword: modalPasswordInput,
          isReset: gmailModal.mode === 'reset_password',
        });
        setModalSubmitting(false);
      } catch {
        setModalError('Unexpected error communicating with server. Please try again.');
        setModalSubmitting(false);
      }
      return;
    }

    const cleanInput = modalUnassign ? '' : modalEmailInput.trim().toLowerCase();

    if (!modalUnassign) {
      if (!cleanInput) {
        setModalError('Please enter a client email address.');
        return;
      }
      if (!EMAIL_REGEX.test(cleanInput) || cleanInput.length > 150) {
        setModalError('Please enter a valid email address (for example: client@domain.com).');
        return;
      }
    }

    setModalSubmitting(true);
    setModalError('');

    try {
      if (gmailModal.mode === 'assign') {
        const res = await assignCardOwnerEmail(gmailModal.slug, cleanInput);
        if (!res.success) {
          setModalError(res.error || 'Could not update card owner email.');
          setModalSubmitting(false);
          return;
        }
      } else {
        if (!modalUnassign && cleanInput === gmailModal.oldEmail) {
          setModalError('The new email must be different from the current email.');
          setModalSubmitting(false);
          return;
        }

        if (!modalUnassign) {
          const authEmailRes = await updateClientAccountEmail(
            gmailModal.oldEmail,
            cleanInput
          );
          if (!authEmailRes.success) {
            setModalError(
              authEmailRes.error || 'Could not update client login email.'
            );
            setModalSubmitting(false);
            return;
          }
        }

        const res = await transferOwnerEmail(gmailModal.oldEmail, cleanInput);
        if (!res.success) {
          setModalError(res.error || 'Could not transfer cards to the new email.');
          setModalSubmitting(false);
          return;
        }
      }

      const [refreshedCards, accountsRes] = await Promise.all([
        getCards(),
        fetchClientAccounts(),
      ]);
      setCards(refreshedCards);
      setClientAccounts(accountsRes.clients);
      setClientAccountsError(accountsRes.error || null);
      setModalSubmitting(false);
      setGmailModal(null);
      resetModalState();
    } catch {
      setModalError('Unexpected error while saving. Please try again.');
      setModalSubmitting(false);
    }
  };

  if (loading || !isLoggedIn) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="w-10 h-10 border-4 border-indigo-600/20 border-t-indigo-600 rounded-full animate-spin" />
      </div>
    );
  }

  // Mandatory First-Login Password Change Gate for Clients
  if (userRole !== 'admin' && mustChangePassword) {
    return (
      <ForcePasswordChangeScreen
        email={userEmail}
        onPasswordUpdated={async () => {
          setMustChangePassword(false);
          setLoading(true);
          try {
            const loadedCards = await getCardsByOwnerEmail(userEmail);
            setCards(loadedCards);
          } finally {
            setLoading(false);
          }
        }}
      />
    );
  }

  // Non-admin client view (Part 3 expands this into the full Client Editor Dashboard)
  if (userRole !== 'admin') {
    return (
      <main className="min-h-screen bg-slate-50 py-10 px-4 md:px-8 font-sans text-slate-800">
        <div className="max-w-3xl mx-auto space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
            <div className="flex items-center gap-3">
              <img src="/logo-navy.svg" alt="VCARDS SPACE" className="h-7 w-auto" />
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500">
                Client Portal
              </span>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              {userEmail && (
                <span className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-600 truncate max-w-[210px]">
                  {userEmail}
                </span>
              )}
              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  router.push('/login');
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 text-slate-600 hover:text-red-600 rounded-xl text-xs font-mono font-bold transition-all shadow-2xs cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-2">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Your Business Cards
            </h1>
            <p className="text-sm text-slate-500 leading-relaxed">
              Signed in as <strong className="text-slate-700 font-mono">{userEmail}</strong>. Your password is set and your account is active. Full client editing controls are coming in the next step.
            </p>
          </div>

          {cards.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-8 text-center space-y-2">
              <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                <Mail className="w-5 h-5" />
              </div>
              <h2 className="font-serif text-lg font-bold text-slate-900">
                No Cards Linked to This Email Yet
              </h2>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Ask VCARDS SPACE support to link your card to <span className="font-mono text-slate-700">{userEmail}</span>, then refresh this page.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {cards.map((card) => (
                <div
                  key={card.slug}
                  className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {card.logo ? (
                      <img
                        src={card.logo}
                        alt={card.name}
                        className="w-14 h-14 object-cover border border-slate-100 shrink-0 bg-white"
                        style={{ borderRadius: (card.avatar_border_radius ?? 50) >= 45 ? '9999px' : '22%' }}
                      />
                    ) : (
                      <div
                        className="w-14 h-14 flex items-center justify-center text-white text-lg font-bold font-serif shrink-0"
                        style={{
                          backgroundColor: card.themeColor,
                          borderRadius: (card.avatar_border_radius ?? 50) >= 45 ? '9999px' : '22%',
                        }}
                      >
                        {card.name.charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-serif text-lg font-bold text-slate-900 truncate">
                        {card.name}
                      </h3>
                      <p className="text-xs font-mono text-slate-400 truncate">
                        /{card.slug} &bull; {getLayoutLabel(card.layout)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => router.push(`/card/${card.slug}`)}
                    className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer"
                    style={{ backgroundColor: card.themeColor || '#0f172a' }}
                  >
                    <span>Open Live Card</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    );
  }

  return (
    <main id="main-landing" className="min-h-screen bg-slate-50 py-10 md:py-12 px-4 md:px-8 font-sans text-slate-800 relative">
      <div className="max-w-5xl mx-auto">

        {/* Top Navigation Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10 pb-4 border-b border-slate-200/80">
          <div className="flex flex-wrap items-center gap-3">
            <img src="/logo-navy.svg" alt="VCARDS SPACE" className="h-7 w-auto" />
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-700 hidden md:inline">Admin Console</span>

            {/* Segmented Tab Switch: Directory vs Clients vs Analytics */}
            <div className="flex items-center p-1 bg-slate-100 rounded-2xl border border-slate-200 sm:ml-3 overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setActiveTab('cards')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'cards'
                    ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Directory</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('clients')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'clients'
                    ? 'bg-white text-emerald-700 shadow-2xs font-semibold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Users className={`w-3.5 h-3.5 ${activeTab === 'clients' ? 'text-emerald-600' : ''}`} />
                <span>Clients</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                    activeTab === 'clients'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-200/80 text-slate-600'
                  }`}
                >
                  {clientsList.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('analytics')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'analytics'
                    ? 'bg-white text-indigo-700 shadow-2xs font-semibold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <BarChart3 className={`w-3.5 h-3.5 ${activeTab === 'analytics' ? 'text-indigo-600' : ''}`} />
                <span>Analytics</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            {!AUTH_DISABLED_FOR_DEVELOPMENT ? (
              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  router.push('/login');
                }}
                className="flex items-center gap-2 px-3.5 py-1.5 bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 text-slate-600 hover:text-red-600 rounded-xl text-xs font-mono font-bold transition-all shadow-2xs cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50/90 border border-amber-200/90 text-amber-900 rounded-xl text-xs font-mono font-bold shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                <span>Auth: Temporarily Paused</span>
              </div>
            )}
          </div>
        </div>

        {activeTab === 'analytics' ? (
          <div className="pt-2 pb-12">
            <div className="mb-8">
              <h1 className="font-serif text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">Visitor & Scan Analytics</h1>
              <p className="text-slate-500 text-xs font-mono uppercase tracking-wider mt-1">Real-time QR scans, shared referrals, and customer contact conversions</p>
            </div>
            <AdminAnalyticsDashboard cards={cards} />
          </div>
        ) : activeTab === 'clients' ? (
          <div className="pt-2 pb-16 space-y-8">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h1 className="font-serif text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
                  Clients &amp; Account Access
                </h1>
                <p className="text-slate-500 text-xs font-mono uppercase tracking-wider mt-1.5">
                  Create client logins, send temporary passwords, or reassign cards anytime
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={openCreateClientModal}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs py-3 px-5 rounded-2xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Create Client Account</span>
                </button>
                <button
                  type="button"
                  onClick={() => router.push('/admin')}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs py-3 px-5 rounded-2xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add New Card</span>
                </button>
              </div>
            </div>

            {clientAccountsError && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200/90 text-amber-900 text-xs flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">Client account management setup note</p>
                  <p className="text-amber-800/90 leading-relaxed">{clientAccountsError}</p>
                </div>
              </div>
            )}

            {/* Summary Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-mono uppercase tracking-wider">
                  <span>Client Accounts</span>
                  <Users className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="font-serif text-3xl font-bold text-slate-900 mt-2">{clientsList.length}</p>
                <p className="text-xs text-slate-500 mt-1">Registered &amp; linked client emails</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-mono uppercase tracking-wider">
                  <span>Assigned Cards</span>
                  <UserCheck className="w-4 h-4 text-indigo-600" />
                </div>
                <p className="font-serif text-3xl font-bold text-slate-900 mt-2">{assignedCount}</p>
                <p className="text-xs text-slate-500 mt-1">Linked to a client account</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-mono uppercase tracking-wider">
                  <span>Unassigned Cards</span>
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                </div>
                <p className="font-serif text-3xl font-bold text-slate-900 mt-2">{unassignedCards.length}</p>
                <p className="text-xs text-slate-500 mt-1">Still live &bull; waiting for client email</p>
              </div>
            </div>

            {/* Search Filter */}
            {(cards.length > 0 || clientsList.length > 0) && (
              <div className="relative max-w-md">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Search className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  value={clientSearchQuery}
                  onChange={(e) => setClientSearchQuery(e.target.value)}
                  placeholder="Search by email, business name, or slug..."
                  className="w-full pl-10 pr-9 py-2.5 bg-white border border-slate-200 rounded-2xl text-sm focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all shadow-2xs placeholder-slate-400"
                />
                {clientSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setClientSearchQuery('')}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}

            {/* Registered & Assigned Clients List */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold text-slate-900">
                  Clients ({filteredClients.length})
                </h2>
              </div>

              {clientsList.length === 0 ? (
                <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-8 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
                    <Mail className="w-6 h-6" />
                  </div>
                  <h3 className="font-serif text-lg font-bold text-slate-900 mb-1">No Client Accounts Yet</h3>
                  <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
                    Create a client email + temporary password here, or inside the card editor when provisioning a new card.
                  </p>
                  <button
                    type="button"
                    onClick={openCreateClientModal}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Create First Client Account</span>
                  </button>
                </div>
              ) : filteredClients.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                  No clients match &ldquo;{clientSearchQuery}&rdquo;.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredClients.map(({ email, cards: clientCards, hasAuthAccount, mustChangePassword: clientPending }) => (
                    <div
                      key={email}
                      className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden"
                    >
                      {/* Client Header */}
                      <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/50">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
                            <Mail className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm sm:text-base font-semibold text-slate-900 truncate font-mono">
                              {email}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                                {clientCards.length} {clientCards.length === 1 ? 'card' : 'cards'} managed
                              </span>
                              {!hasAuthAccount ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-mono font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                  No login password yet
                                </span>
                              ) : clientPending ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-mono font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                  <Clock className="w-3 h-3" />
                                  Pending password change
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-mono font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Active login
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openResetPasswordModal(email, hasAuthAccount)}
                            className="flex-1 sm:flex-initial shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 transition-all cursor-pointer active:scale-[0.98]"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>{hasAuthAccount ? 'Reset Password' : 'Set Temp Password'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openTransferModal(email, clientCards.length)}
                            className="flex-1 sm:flex-initial shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white hover:bg-slate-900 text-slate-700 hover:text-white border border-slate-200 hover:border-slate-900 transition-all cursor-pointer shadow-2xs active:scale-[0.98]"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Change Email</span>
                          </button>
                        </div>
                      </div>

                      {/* Cards Managed by This Client */}
                      {clientCards.length === 0 ? (
                        <div className="p-4 sm:px-6 text-xs text-slate-500 flex items-center justify-between gap-3">
                          <span>Account created. No cards assigned to this client yet.</span>
                          <button
                            type="button"
                            onClick={() => router.push('/admin')}
                            className="text-indigo-600 hover:text-indigo-700 font-semibold cursor-pointer shrink-0"
                          >
                            Create &amp; assign card &rarr;
                          </button>
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {clientCards.map((card) => (
                            <div
                              key={card.slug}
                              className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {card.logo ? (
                                  <img
                                    src={card.logo}
                                    alt={card.name}
                                    className="w-10 h-10 object-cover border border-slate-200 shrink-0 bg-white"
                                    style={{ borderRadius: (card.avatar_border_radius ?? 50) >= 45 ? '9999px' : '22%' }}
                                  />
                                ) : (
                                  <div
                                    className="w-10 h-10 flex items-center justify-center text-white text-sm font-bold font-serif shrink-0"
                                    style={{
                                      backgroundColor: card.themeColor,
                                      borderRadius: (card.avatar_border_radius ?? 50) >= 45 ? '9999px' : '22%',
                                    }}
                                  >
                                    {card.name.charAt(0)}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-semibold text-sm text-slate-900 truncate">
                                      {card.name}
                                    </span>
                                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                      {getLayoutLabel(card.layout)}
                                    </span>
                                  </div>
                                  <p className="text-xs font-mono text-slate-400 truncate mt-0.5">
                                    /{card.slug}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => openAssignModal(card, e)}
                                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 transition-colors cursor-pointer"
                                >
                                  Reassign
                                </button>
                                <button
                                  type="button"
                                  onClick={() => router.push(`/admin?edit=${card.slug}`)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 hover:text-indigo-600 bg-white border border-slate-200 hover:border-indigo-200 transition-colors cursor-pointer"
                                >
                                  <Edit className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => router.push(`/card/${card.slug}`)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                                  style={{ backgroundColor: card.themeColor || '#0f172a' }}
                                >
                                  <span>Visit</span>
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Unassigned Cards Section */}
            {filteredUnassignedCards.length > 0 && (
              <div className="pt-4 border-t border-slate-200 space-y-4">
                <div>
                  <h2 className="font-serif text-xl font-bold text-slate-900">
                    Unassigned Cards ({filteredUnassignedCards.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    These public cards are live and working normally, with no client email linked yet.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredUnassignedCards.map((card) => (
                    <div
                      key={card.slug}
                      className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3 shadow-2xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {card.logo ? (
                          <img
                            src={card.logo}
                            alt={card.name}
                            className="w-11 h-11 object-cover border border-slate-200 shrink-0 bg-white"
                            style={{ borderRadius: (card.avatar_border_radius ?? 50) >= 45 ? '9999px' : '22%' }}
                          />
                        ) : (
                          <div
                            className="w-11 h-11 flex items-center justify-center text-white text-sm font-bold font-serif shrink-0"
                            style={{
                              backgroundColor: card.themeColor,
                              borderRadius: (card.avatar_border_radius ?? 50) >= 45 ? '9999px' : '22%',
                            }}
                          >
                            {card.name.charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-semibold text-sm text-slate-900 truncate">{card.name}</p>
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                              {getLayoutLabel(card.layout)}
                            </span>
                          </div>
                          <p className="text-xs font-mono text-slate-400 truncate">/{card.slug}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => router.push(`/admin?edit=${card.slug}`)}
                          className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                          title="Edit card"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => openAssignModal(card, e)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-all cursor-pointer active:scale-[0.98]"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Assign Client</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Hero Branding Section */}
            <div className="text-center max-w-2xl mx-auto mb-16 pt-8 md:pt-0 flex flex-col items-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="mb-4"
              >
                <img
                  src="/logo-navy.svg"
                  alt="VCARDS SPACE Logo"
                  className="h-16 w-auto object-contain mx-auto"
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-slate-100 text-slate-700 rounded-full text-xs font-mono font-bold tracking-widest uppercase mb-4 border border-slate-200"
              >
                <Layers className="w-3.5 h-3.5 text-slate-600" /> VCARDS SPACE &bull; NFC Platform
              </motion.div>

              <motion.h1
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="font-serif text-5xl md:text-6xl font-bold tracking-tight text-slate-900 mb-6 leading-tight"
              >
                VCARDS SPACE
              </motion.h1>
            </div>

            {/* Action Callouts */}
            <div className="mb-16">
              {/* Prompt to Admin Portal */}
              <div className="w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden">
                <div className="space-y-3 max-w-2xl">
                  <span className="text-[10px] font-mono tracking-widest text-indigo-600 uppercase font-bold bg-indigo-50 px-2.5 py-1 rounded-md border border-indigo-100">Management Suite</span>
                  <h3 className="font-serif text-2xl font-bold text-slate-900">Provision Client Landing Page</h3>
                  <p className="text-slate-500 text-sm font-sans leading-relaxed">
                    Add business credentials, create or assign a client account, choose the card design, and generate an instantly operational NFC card endpoint.
                  </p>
                </div>

                <button
                  onClick={() => router.push('/admin')}
                  className="w-full md:w-auto shrink-0 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm py-4 px-6 rounded-2xl shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-5 h-5" /> Add Client Card
                </button>
              </div>
            </div>

            {/* Client Directories Section */}
            <div className="border-t border-slate-200 pt-10">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div>
                  <h2 className="font-serif text-3xl font-bold text-slate-900 tracking-tight">Active Client Pages</h2>
                  <p className="text-slate-500 text-xs font-mono uppercase tracking-wider mt-1">Directory database</p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
                  {cards.length > 0 && (
                    <div className="relative w-full sm:w-72">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Search className="w-4 h-4" />
                      </span>
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search cards, slugs, or email..."
                        className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-2xl text-sm focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all shadow-xs placeholder-slate-400"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}

                  <span className="text-xs font-mono font-bold text-slate-500 bg-white border border-slate-200 px-3 py-2 sm:py-1 rounded-full shadow-xs shrink-0 self-start sm:self-auto text-center">
                    {loading ? '--' : searchQuery ? `${filteredCards.length} of ${cards.length} Active` : `${cards.length} Active`}
                  </span>
                </div>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="bg-white h-44 rounded-3xl animate-pulse border border-dashed border-slate-200" />
                  ))}
                </div>
              ) : cards.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200 p-8 flex flex-col items-center">
                  <div className="w-44 h-44 sm:w-52 sm:h-52 mb-6 overflow-hidden rounded-3xl shadow-md border border-slate-100 bg-slate-50 group transition-transform hover:scale-105 duration-300">
                    <img
                      src="/images/empty_db.jpg"
                      alt="Empty database illustration"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <h3 className="font-serif text-2xl font-bold text-slate-800 mb-2">No Custom Landers Yet</h3>
                  <p className="text-slate-500 text-sm max-w-md mx-auto mb-6 leading-relaxed">
                    Your VCARDS SPACE client cards database is empty. Visit the management portal to configure your first client card.
                  </p>
                  <button
                    onClick={() => router.push('/admin')}
                    className="bg-slate-900 text-white text-xs font-mono uppercase tracking-widest font-bold py-3.5 px-7 rounded-2xl hover:bg-slate-800 transition-all shadow-xs hover:shadow-md active:scale-95 cursor-pointer flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" /> Create First Card
                  </button>
                </div>
              ) : filteredCards.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200 p-8 flex flex-col items-center">
                  <div className="w-44 h-44 sm:w-52 sm:h-52 mb-6 overflow-hidden rounded-3xl shadow-md border border-slate-100 bg-slate-50 group transition-transform hover:scale-105 duration-300">
                    <img
                      src="/images/no_matches.jpg"
                      alt="No search results illustration"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <h3 className="font-serif text-2xl font-bold text-slate-800 mb-2">No Client Matches Found</h3>
                  <p className="text-slate-500 text-sm max-w-md mx-auto mb-6 leading-relaxed">
                    No custom card configurations match your query &ldquo;<span className="font-semibold text-slate-700">{searchQuery}</span>&rdquo;.
                  </p>
                  <button
                    onClick={() => setSearchQuery('')}
                    className="bg-slate-900 text-white text-xs font-mono uppercase tracking-widest font-bold py-3.5 px-7 rounded-2xl hover:bg-slate-800 transition-all shadow-xs hover:shadow-md active:scale-95 cursor-pointer"
                  >
                    Clear Search Filter
                  </button>
                </div>
              ) : (
                <motion.div
                  variants={containerVariants}
                  initial="hidden"
                  animate="show"
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                >
                  {filteredCards.map((card) => {
                    const ownerEmail = (card.owner_email || '').trim().toLowerCase();
                    return (
                      <motion.div
                        key={card.slug}
                        variants={itemVariants}
                        whileHover={{ y: -6, scale: 1.025 }}
                        className="group bg-white rounded-3xl p-6 border border-slate-200 hover:border-indigo-500/40 hover:shadow-lg transition-all flex flex-col justify-between min-h-[248px] relative overflow-hidden"
                      >
                        {/* Top Stripe Decoration */}
                        <div
                          className="absolute top-0 left-0 right-0 h-1.5"
                          style={{ backgroundColor: card.themeColor }}
                        />

                        <div className="space-y-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[10px] font-mono text-slate-400 font-bold uppercase truncate">
                                /{card.slug}
                              </span>
                              <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                                {getLayoutLabel(card.layout)}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => handleCopyLink(card.slug, e)}
                              title="Copy full NFC public card link to clipboard"
                              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold transition-all cursor-pointer border shadow-2xs shrink-0 ${
                                copiedSlug === card.slug
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300 ring-2 ring-emerald-500/20'
                                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              {copiedSlug === card.slug ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Copied!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                                  <span>Copy NFC URL</span>
                                </>
                              )}
                            </button>
                          </div>

                          <div className="flex items-center gap-3.5">
                            {card.logo ? (
                              <img
                                src={card.logo}
                                alt={card.name}
                                loading="lazy"
                                decoding="async"
                                className="w-16 h-16 object-cover p-0 bg-white border border-slate-100 shrink-0 shadow-xs overflow-hidden"
                                style={{ borderRadius: (card.avatar_border_radius ?? 50) >= 45 ? '9999px' : '22%' }}
                              />
                            ) : (
                              <div
                                className="w-16 h-16 flex items-center justify-center text-white text-lg font-bold font-serif shrink-0 shadow-xs overflow-hidden"
                                style={{
                                  backgroundColor: card.themeColor,
                                  borderRadius: (card.avatar_border_radius ?? 50) >= 45 ? '9999px' : '22%',
                                }}
                              >
                                {card.name.charAt(0)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <h3 className="font-serif text-lg font-bold text-slate-900 tracking-tight leading-tight group-hover:text-indigo-600 transition-colors line-clamp-1">
                                {card.name}
                              </h3>
                              <p className="text-[9.5px] font-mono tracking-wider text-slate-400 font-bold uppercase mt-0.5 line-clamp-2">
                                {card.tagline || 'NFC Client Card'}
                              </p>
                            </div>
                          </div>

                          {/* Owner Email Badge */}
                          <div>
                            <button
                              type="button"
                              onClick={(e) => openAssignModal(card, e)}
                              title={ownerEmail ? 'Click to update client email' : 'Click to assign client email'}
                              className={`w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-mono transition-colors cursor-pointer text-left ${
                                ownerEmail
                                  ? 'bg-emerald-50/70 hover:bg-emerald-50 text-emerald-800 border border-emerald-200/70'
                                  : 'bg-amber-50/80 hover:bg-amber-100/70 text-amber-800 border border-amber-200/80'
                              }`}
                            >
                              <Mail className={`w-3.5 h-3.5 shrink-0 ${ownerEmail ? 'text-emerald-600' : 'text-amber-600'}`} />
                              <span className="truncate flex-1">
                                {ownerEmail || 'Unassigned — Assign Client'}
                              </span>
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-slate-100 mt-4">
                          <span className="text-[10px] font-mono text-slate-400">
                            CTA: <strong className="text-slate-600 uppercase font-bold">{card.primary_action}</strong>
                          </span>

                          <div className="flex items-center gap-3">
                            <button
                              onClick={() => setActiveTab('analytics')}
                              className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors cursor-pointer"
                            >
                              Stats
                            </button>
                            <span className="text-slate-200 text-xs" aria-hidden="true">|</span>
                            <button
                              onClick={() => router.push(`/admin?edit=${card.slug}`)}
                              className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors cursor-pointer"
                            >
                              Edit
                            </button>
                            <span className="text-slate-200 text-xs" aria-hidden="true">|</span>
                            <button
                              onClick={() => router.push(`/card/${card.slug}`)}
                              className="flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer"
                              style={{ color: card.themeColor }}
                            >
                              Visit Card
                              <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </motion.div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Client Account / Card Ownership Modal */}
      {gmailModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={closeGmailModal}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-7 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${
                    gmailModal.mode === 'reset_password'
                      ? 'bg-amber-50 text-amber-700 border-amber-200/80'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                  }`}
                >
                  {gmailModal.mode === 'transfer' ? (
                    <RefreshCw className="w-5 h-5" />
                  ) : gmailModal.mode === 'create_client' ? (
                    <UserPlus className="w-5 h-5" />
                  ) : gmailModal.mode === 'reset_password' ? (
                    <KeyRound className="w-5 h-5" />
                  ) : (
                    <Mail className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="font-serif text-xl font-bold text-slate-900">
                    {gmailModal.mode === 'create_client'
                      ? 'Create Client Account'
                      : gmailModal.mode === 'reset_password'
                      ? gmailModal.isNewLogin
                        ? 'Set Temporary Password'
                        : 'Reset Client Password'
                      : gmailModal.mode === 'transfer'
                      ? 'Change Client Email'
                      : gmailModal.currentEmail
                      ? 'Update Card Client'
                      : 'Assign Card to Client'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {gmailModal.mode === 'create_client'
                      ? 'Client sets their own password on first sign-in'
                      : gmailModal.mode === 'reset_password'
                      ? `For ${gmailModal.email}`
                      : gmailModal.mode === 'transfer'
                      ? `Moves login & ${gmailModal.cardCount} ${gmailModal.cardCount === 1 ? 'card' : 'cards'} to a new email`
                      : `Card: ${gmailModal.cardName} (/${gmailModal.slug})`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeGmailModal}
                disabled={modalSubmitting}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createdCredentials ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2.5 text-xs">
                  <div className="flex items-center gap-2 text-emerald-800 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      {createdCredentials.isReset
                        ? 'Temporary password updated!'
                        : 'Client account ready!'}
                    </span>
                  </div>
                  <div className="bg-white/90 rounded-xl p-3 border border-emerald-200/70 space-y-1.5 font-mono text-[11px] text-slate-700">
                    <div>
                      <span className="text-slate-400">Email: </span>
                      <span className="font-bold text-slate-900 break-all">
                        {createdCredentials.email}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Temp Password: </span>
                      <span className="font-bold text-slate-900">
                        {createdCredentials.tempPassword}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-emerald-800/90 leading-relaxed">
                    When they sign in with this temporary password, the app will require them to set their own private password first.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCopyCredentialsMessage}
                  className="w-full py-3 px-4 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {copiedCreds ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Copied WhatsApp Message!</span>
                    </>
                  ) : (
                    <>
                      <MessageCircle className="w-4 h-4" />
                      <span>Copy WhatsApp Login Message</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={closeGmailModal}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                {gmailModal.mode === 'transfer' && (
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <span className="font-mono uppercase tracking-wider text-slate-400 font-bold block text-[10px]">
                      Current Email ({gmailModal.cardCount} {gmailModal.cardCount === 1 ? 'card' : 'cards'})
                    </span>
                    <span className="font-mono font-semibold text-slate-800 break-all">
                      {gmailModal.oldEmail}
                    </span>
                  </div>
                )}

                <form onSubmit={handleSaveGmailModal} className="space-y-4">
                  {gmailModal.mode !== 'reset_password' && (
                    <div>
                      <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                        {gmailModal.mode === 'transfer' ? 'New Client Email' : 'Client Email'}
                      </label>
                      <input
                        type="email"
                        value={modalEmailInput}
                        onChange={(e) => {
                          setModalEmailInput(e.target.value);
                          if (modalError) setModalError('');
                        }}
                        disabled={modalUnassign || modalSubmitting}
                        placeholder="client@domain.com"
                        autoFocus
                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 disabled:bg-slate-100 disabled:text-slate-400"
                      />

                      {gmailModal.mode === 'assign' && allClientEmails.length > 0 && !modalUnassign && (
                        <div className="mt-2.5 space-y-1.5">
                          <span className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                            Or pick an existing client
                          </span>
                          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                            {allClientEmails.map((existingEmail) => (
                              <button
                                key={existingEmail}
                                type="button"
                                onClick={() => {
                                  setModalEmailInput(existingEmail);
                                  if (modalError) setModalError('');
                                }}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors cursor-pointer ${
                                  modalEmailInput.trim().toLowerCase() === existingEmail
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                                }`}
                              >
                                {existingEmail}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {(gmailModal.mode === 'create_client' || gmailModal.mode === 'reset_password') && (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-600">
                          Temporary Password
                        </label>
                        <button
                          type="button"
                          onClick={() => setModalPasswordInput(generateTempPassword(10))}
                          disabled={modalSubmitting}
                          className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                        >
                          Generate new
                        </button>
                      </div>
                      <input
                        type="text"
                        value={modalPasswordInput}
                        onChange={(e) => {
                          setModalPasswordInput(e.target.value);
                          if (modalError) setModalError('');
                        }}
                        disabled={modalSubmitting}
                        placeholder="Minimum 8 characters"
                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-mono text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                      />
                      <p className="text-[11px] text-slate-500 mt-1.5">
                        Client must change this temporary password immediately after signing in.
                      </p>
                    </div>
                  )}

                  {(gmailModal.mode === 'transfer' ||
                    (gmailModal.mode === 'assign' && Boolean(gmailModal.currentEmail))) && (
                    <label className="flex items-center gap-2.5 text-xs text-slate-600 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={modalUnassign}
                        onChange={(e) => {
                          setModalUnassign(e.target.checked);
                          if (modalError) setModalError('');
                        }}
                        disabled={modalSubmitting}
                        className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                      />
                      <span>
                        {gmailModal.mode === 'transfer'
                          ? 'Unassign all cards from this email instead'
                          : 'Remove client email from this card (leave unassigned)'}
                      </span>
                    </label>
                  )}

                  {modalError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{modalError}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={closeGmailModal}
                      disabled={modalSubmitting}
                      className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={modalSubmitting}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-all cursor-pointer disabled:opacity-60"
                    >
                      {modalSubmitting && (
                        <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      )}
                      <span>
                        {modalSubmitting
                          ? 'Saving...'
                          : gmailModal.mode === 'create_client'
                          ? 'Create Client Account'
                          : gmailModal.mode === 'reset_password'
                          ? 'Save Temporary Password'
                          : modalUnassign
                          ? 'Remove Client Email'
                          : gmailModal.mode === 'transfer'
                          ? 'Transfer & Update Email'
                          : 'Save Client Email'}
                      </span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

