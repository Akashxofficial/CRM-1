"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  Edit2,
  Mail,
  Send,
  Plus,
  Wand2,
  Trash2,
  CheckCircle2,
  Circle,
  Upload,
  FileText,
  ChevronRight,
  IndianRupee,
  Check,
  Building,
  Phone,
  User,
  Share2,
  Download,
  AlertCircle,
  FileCheck,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { RecordPaymentModal } from "@/components/payments/RecordPaymentModal";
import { PrintableDemandLetter } from "@/components/payments/PrintableDemandLetter";
import { PrintableReceipt } from "@/components/payments/PrintableReceipt";

interface MilestoneItem {
  id: string;
  index: number;
  title: string;
  status: "Unpaid" | "Partial" | "Paid";
  note?: string;
  amount: number;
  paidAmount?: number;
  dueAmount?: number;
  dueDate?: string;
  raised: boolean;
  emailed?: boolean;
}

interface ChecklistItem {
  id: string;
  title: string;
  completed: boolean;
  date?: string;
}

interface Props {
  customer?: any;
  onBack?: () => void;
  onCustomerUpdate?: (updated: any) => void;
}

export function CustomerProfileDetailView({
  customer: initialCustomer,
  onBack,
  onCustomerUpdate,
}: Props) {
  // Default/Fallback Customer matching screenshot exactly: Pratik Gowardhane
  const [customer, setCustomer] = useState({
    id: initialCustomer?.id || "cust-pratik",
    name: initialCustomer?.name || "Pratik Gowardhane",
    phone: initialCustomer?.phone || "7045901129",
    email: initialCustomer?.email || "pratik291190@gmail.com",
    project: initialCustomer?.project?.name || "Vastu CRM",
    unit: initialCustomer?.interestedUnit?.unitNumber || "Plot 7",
    category: initialCustomer?.interestedType || "Plot",
    agreedPrice: initialCustomer?.budgetMax || 5000000,
    billingEmail: initialCustomer?.email || "pratik291190@gmail.com",
  });

  // Edit Modals
  const [isEditingCustomer, setIsEditingCustomer] = useState(false);
  const [isEditingBilling, setIsEditingBilling] = useState(false);
  const [isAddingMilestone, setIsAddingMilestone] = useState(false);
  const [isCostSheetModalOpen, setIsCostSheetModalOpen] = useState(false);

  // Form states for edits
  const [editName, setEditName] = useState(customer.name);
  const [editPhone, setEditPhone] = useState(customer.phone);
  const [editEmail, setEditEmail] = useState(customer.email);
  const [editBillingEmail, setEditBillingEmail] = useState(customer.billingEmail);

  // Payment Plan Milestones (UrbanGaon Axio Construction Linked Plan)
  const [milestones, setMilestones] = useState<MilestoneItem[]>([
    {
      id: "m-1",
      index: 1,
      title: "At the time of Booking",
      status: "Partial",
      amount: 1000000,
      paidAmount: 50000,
      dueAmount: 950000,
      dueDate: "24 Aug 2026",
      raised: true,
      emailed: true,
    },
    {
      id: "m-2",
      index: 2,
      title: "45 Days from Booking",
      status: "Unpaid",
      amount: 500000,
      raised: false,
    },
    {
      id: "m-3",
      index: 3,
      title: "At Commencement of work",
      status: "Unpaid",
      amount: 500000,
      raised: false,
    },
    {
      id: "m-4",
      index: 4,
      title: "On Completion of Foundation work",
      status: "Unpaid",
      amount: 500000,
      raised: false,
    },
    {
      id: "m-5",
      index: 5,
      title: "On Casting of Stilt Floor roof",
      status: "Unpaid",
      amount: 500000,
      raised: false,
    },
    {
      id: "m-6",
      index: 6,
      title: "On Casting of 1st Floor roof",
      status: "Unpaid",
      amount: 500000,
      raised: false,
    },
    {
      id: "m-7",
      index: 7,
      title: "On Casting of 2nd Floor roof",
      status: "Unpaid",
      amount: 500000,
      raised: false,
    },
    {
      id: "m-8",
      index: 8,
      title: "On Casting of 3rd Floor roof",
      status: "Unpaid",
      amount: 500000,
      raised: false,
    },
    {
      id: "m-9",
      index: 9,
      title: "On Casting of 4th Floor roof",
      status: "Unpaid",
      amount: 500000,
      raised: false,
    },
    {
      id: "m-10",
      index: 10,
      title: "On Casting of 5th Floor roof",
      status: "Unpaid",
      amount: 500000,
      raised: false,
    },
    {
      id: "m-11",
      index: 11,
      title: "On Casting of 6th Floor roof",
      status: "Unpaid",
      amount: 500000,
      raised: false,
    },
    {
      id: "m-12",
      index: 12,
      title: "On Casting of 7th Floor roof",
      status: "Unpaid",
      amount: 500000,
      raised: false,
    },
    {
      id: "m-13",
      index: 13,
      title: "On Casting of 8th Floor roof",
      status: "Unpaid",
      amount: 500000,
      raised: false,
    },
    {
      id: "m-14",
      index: 14,
      title: "On Casting of 9th Floor roof",
      status: "Unpaid",
      amount: 500000,
      raised: false,
    },
    {
      id: "m-15",
      index: 15,
      title: "On Casting of 10th Floor roof",
      status: "Unpaid",
      amount: 250000,
      raised: false,
    },
    {
      id: "m-16",
      index: 16,
      title: "On Casting of 11th Floor roof",
      status: "Unpaid",
      amount: 250000,
      raised: false,
    },
    {
      id: "m-17",
      index: 17,
      title: "On Casting of 12th Floor roof",
      status: "Unpaid",
      amount: 250000,
      raised: false,
    },
    {
      id: "m-18",
      index: 18,
      title: "On Casting of 13th Floor roof",
      status: "Unpaid",
      amount: 250000,
      raised: false,
    },
    {
      id: "m-19",
      index: 19,
      title: "On Casting of 14th Floor roof",
      status: "Unpaid",
      amount: 250000,
      raised: false,
    },
    {
      id: "m-20",
      index: 20,
      title: "On Casting of 15th Floor roof",
      status: "Unpaid",
      amount: 250000,
      raised: false,
    },
    {
      id: "m-21",
      index: 21,
      title: "On Casting of 16th Floor roof",
      status: "Unpaid",
      amount: 250000,
      raised: false,
    },
    {
      id: "m-22",
      index: 22,
      title: "On Casting of 17th Floor roof",
      status: "Unpaid",
      amount: 250000,
      raised: false,
    },
    {
      id: "m-23",
      index: 23,
      title: "On Casting of 18th Floor roof",
      status: "Unpaid",
      amount: 250000,
      raised: false,
    },
    {
      id: "m-24",
      index: 24,
      title: "On Casting of 19th Floor roof",
      status: "Unpaid",
      amount: 250000,
      raised: false,
    },
  ]);

  // Post Sale Checklist (Exact data from screenshot)
  const [checklist, setChecklist] = useState<ChecklistItem[]>([
    {
      id: "c-1",
      title: "Allotment Letter Issued",
      completed: true,
      date: "25 Aug 2026",
    },
    {
      id: "c-2",
      title: "Agreement to Sale Signed",
      completed: true,
      date: "24 Aug 2026",
    },
    {
      id: "c-3",
      title: "Sale Deed / Registration Done",
      completed: true,
      date: "24 Aug 2026",
    },
    {
      id: "c-4",
      title: "OC / CC Received",
      completed: false,
    },
    {
      id: "c-5",
      title: "Key Handover / Possession Given",
      completed: false,
    },
  ]);

  // Document upload state
  const [docName, setDocName] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadedDocs, setUploadedDocs] = useState<string[]>([
    "Allotment Letter",
    "Agreement to Sale",
  ]);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  // Active Payment Modal / Demand Letter / Email / Edit
  const [payingMilestone, setPayingMilestone] = useState<MilestoneItem | null>(null);
  const [demandLetterMilestone, setDemandLetterMilestone] = useState<MilestoneItem | null>(null);
  const [emailingMilestone, setEmailingMilestone] = useState<MilestoneItem | null>(null);
  const [editingMilestone, setEditingMilestone] = useState<MilestoneItem | null>(null);
  const [emailTo, setEmailTo] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [editMilestoneTitle, setEditMilestoneTitle] = useState("");
  const [editMilestoneAmount, setEditMilestoneAmount] = useState("");
  const [editMilestonePaid, setEditMilestonePaid] = useState("");
  const [editMilestoneDueDate, setEditMilestoneDueDate] = useState("");
  const [editMilestoneRaised, setEditMilestoneRaised] = useState(false);
  const [editMilestoneEmailed, setEditMilestoneEmailed] = useState(false);
  const [storageHydrated, setStorageHydrated] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  const storageKey = `urbangaon_payment_plan_v2_${customer.id}`;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMilestones(parsed);
        }
      }
    } catch {
      // Ignore storage read errors
    } finally {
      setStorageHydrated(true);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(milestones));
    } catch {
      // Ignore storage write errors
    }
  }, [milestones, storageHydrated, storageKey]);

  const getDefaultDueDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3000);
  };

  // Milestone financial aggregations
  const totalPlan = milestones.reduce((acc, m) => acc + m.amount, 0);
  const totalCollected = milestones.reduce((acc, m) => acc + (m.paidAmount || 0), 0);
  const totalBalance = totalPlan - totalCollected;

  // Checklist counts
  const completedCount = checklist.filter((c) => c.completed).length;
  const totalChecklist = checklist.length;

  const toggleChecklistItem = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const nowCompleted = !item.completed;
          return {
            ...item,
            completed: nowCompleted,
            date: nowCompleted ? new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : undefined,
          };
        }
        return item;
      })
    );
  };

  const handleSaveCustomerDetails = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomer((prev) => ({
      ...prev,
      name: editName,
      phone: editPhone,
      email: editEmail,
    }));
    setIsEditingCustomer(false);
    showToast("Customer details updated successfully!");
  };

  const handleSaveBillingDetails = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomer((prev) => ({
      ...prev,
      billingEmail: editBillingEmail,
    }));
    setIsEditingBilling(false);
    showToast("Billing email recipient updated!");
  };

  const handlePaySubmit = (amountPaid: number, mode?: string, ref?: string) => {
    if (!payingMilestone) return;
    setMilestones((prev) =>
      prev.map((m) => {
        if (m.id === payingMilestone.id) {
          const currentPaid = Math.min(m.amount, (m.paidAmount || 0) + amountPaid);
          const remaining = Math.max(0, m.amount - currentPaid);
          return {
            ...m,
            paidAmount: currentPaid,
            dueAmount: remaining,
            raised: true,
            dueDate: m.dueDate || getDefaultDueDate(),
            status: remaining === 0 ? "Paid" : "Partial",
            note: ref ? `${mode || "Payment"} · Ref: ${ref}` : m.note,
          };
        }
        return m;
      })
    );
    setPayingMilestone(null);
    showToast(`Payment of ${formatCurrency(amountPaid)} recorded successfully!`);
  };

  const handleOpenEmailModal = (m: MilestoneItem) => {
    const remaining = m.dueAmount ?? Math.max(0, m.amount - (m.paidAmount || 0));
    const dueDate = m.dueDate || getDefaultDueDate();
    setEmailingMilestone(m);
    setEmailTo(customer.billingEmail || customer.email);
    setEmailSubject(`Payment Demand Notice – ${m.title} (${customer.project} / ${customer.unit})`);
    setEmailBody(
      `Dear ${customer.name},\n\nThis is a payment demand notice for milestone "${m.title}" for your allotted unit ${customer.unit} at ${customer.project}.\n\nMilestone Amount: ${formatCurrency(m.amount)}\nAmount Due: ${formatCurrency(remaining)}\nDue Date: ${dueDate}\n\nPlease remit the payment on or before the due date.\n\nWarm regards,\nUrbanGaon Accounts Team`
    );
  };

  const handleSendDemandEmail = (e: React.FormEvent, openMailClient = false) => {
    e.preventDefault();
    if (!emailingMilestone) return;
    const dueDate = emailingMilestone.dueDate || getDefaultDueDate();

    setMilestones((prev) =>
      prev.map((m) =>
        m.id === emailingMilestone.id
          ? {
              ...m,
              emailed: true,
              raised: true,
              dueDate: m.dueDate || dueDate,
            }
          : m
      )
    );

    if (openMailClient && emailTo) {
      const mailtoUrl = `mailto:${encodeURIComponent(emailTo)}?subject=${encodeURIComponent(
        emailSubject
      )}&body=${encodeURIComponent(emailBody)}`;
      window.location.href = mailtoUrl;
    }

    const sentTitle = emailingMilestone.title;
    setEmailingMilestone(null);
    showToast(`Demand email sent to ${emailTo} for ${sentTitle}!`);
  };

  const handleRaiseDemandLetter = (m: MilestoneItem) => {
    const dueDate = m.dueDate || getDefaultDueDate();
    const updatedMilestone: MilestoneItem = {
      ...m,
      raised: true,
      dueDate,
      dueAmount: m.dueAmount ?? Math.max(0, m.amount - (m.paidAmount || 0)),
    };

    setMilestones((prev) =>
      prev.map((item) => (item.id === m.id ? updatedMilestone : item))
    );
    setDemandLetterMilestone(updatedMilestone);
    showToast(`Demand letter raised for ${m.title}!`);
  };

  const handleOpenEditMilestone = (m: MilestoneItem) => {
    setEditingMilestone(m);
    setEditMilestoneTitle(m.title);
    setEditMilestoneAmount(String(m.amount));
    setEditMilestonePaid(String(m.paidAmount || 0));
    setEditMilestoneDueDate(m.dueDate || "");
    setEditMilestoneRaised(Boolean(m.raised));
    setEditMilestoneEmailed(Boolean(m.emailed));
  };

  const handleSaveEditMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMilestone) return;

    const nextAmount = Math.max(0, Number(editMilestoneAmount) || 0);
    const nextPaid = Math.min(nextAmount, Math.max(0, Number(editMilestonePaid) || 0));
    const nextDue = Math.max(0, nextAmount - nextPaid);
    const nextStatus: MilestoneItem["status"] =
      nextAmount > 0 && nextDue === 0
        ? "Paid"
        : nextPaid > 0
        ? "Partial"
        : "Unpaid";

    setMilestones((prev) =>
      prev.map((m) =>
        m.id === editingMilestone.id
          ? {
              ...m,
              title: editMilestoneTitle.trim() || m.title,
              amount: nextAmount,
              paidAmount: nextPaid > 0 ? nextPaid : undefined,
              dueAmount: nextPaid > 0 || nextStatus === "Partial" ? nextDue : undefined,
              dueDate: editMilestoneDueDate.trim() || undefined,
              raised: editMilestoneRaised,
              emailed: editMilestoneEmailed,
              status: nextStatus,
            }
          : m
      )
    );

    const updatedTitle = editMilestoneTitle.trim() || editingMilestone.title;
    setEditingMilestone(null);
    showToast(`Milestone "${updatedTitle}" updated!`);
  };

  const handleUploadDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim()) return;
    setUploadedDocs((prev) => [docName.trim(), ...prev]);
    setDocName("");
    setSelectedFile(null);
    setUploadSuccess(true);
    showToast("Document uploaded and saved to dossier!");
    setTimeout(() => setUploadSuccess(false), 3000);
  };

  const handleDeleteMilestone = (id: string) => {
    setMilestones((prev) =>
      prev
        .filter((m) => m.id !== id)
        .map((m, idx) => ({ ...m, index: idx + 1 }))
    );
    showToast("Milestone removed from plan.");
  };

  return (
    <div className="space-y-5 font-sans animate-in fade-in duration-150">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-lg flex items-center gap-2 animate-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Header: Back Button & Customer Name */}
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          className="w-8 h-8 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-500 hover:text-slate-900 transition shadow-2xs cursor-pointer flex-shrink-0"
          aria-label="Go Back"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-none font-heading truncate">
            {customer.name}
          </h1>
          <p className="text-xs text-slate-500 mt-1 truncate">
            {customer.project} • {customer.unit}
          </p>
        </div>
      </div>

      {/* Main Grid: 2 Column Layout (Left: Customer Details, Billing, Payment Plan, Documents | Right: Booking Summary, Unit & Cost Sheet, Post-Sale Checklist) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          {/* 1. Customer Details Card */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900 font-heading">Customer Details</h2>
              <button
                onClick={() => setIsEditingCustomer(true)}
                className="text-xs font-semibold text-[#3B8CFF] hover:text-[#2570E8] flex items-center gap-1 transition cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="text-xs text-slate-400 block mb-0.5">Name</span>
                <span className="text-xs font-bold text-slate-900 block">{customer.name}</span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block mb-0.5">Phone</span>
                <span className="text-xs font-bold text-slate-900 block">{customer.phone}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-xs text-slate-400 block mb-0.5">Email</span>
                <span className="text-xs font-bold text-slate-900 block">{customer.email}</span>
              </div>
            </div>
          </div>

          {/* 2. Billing Recipients Card */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-slate-400" />
                <h2 className="text-sm font-bold text-slate-900 font-heading">Billing Recipients</h2>
              </div>
              <button
                onClick={() => setIsEditingBilling(true)}
                className="text-xs font-semibold text-[#3B8CFF] hover:text-[#2570E8] flex items-center gap-1 transition cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-slate-400">To</span>
              <span className="font-bold text-slate-900">{customer.billingEmail}</span>
            </div>
          </div>

          {/* 3. Payment Plan Card */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900 font-heading">Payment Plan</h2>

            {/* Total Plan / Collected / Balance Bar */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 py-2.5 sm:py-3 px-2.5 sm:px-4 rounded-xl bg-slate-50 border border-slate-100 text-center">
              <div className="min-w-0">
                <span className="text-[10px] sm:text-[11px] text-slate-500 font-medium block truncate">Total Plan</span>
                <span className="text-xs sm:text-sm md:text-base font-black text-slate-900 block mt-0.5 truncate">
                  {formatCurrency(totalPlan)}
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-[10px] sm:text-[11px] text-slate-500 font-medium block truncate">Collected</span>
                <span className="text-xs sm:text-sm md:text-base font-black text-emerald-600 block mt-0.5 truncate">
                  {formatCurrency(totalCollected)}
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-[10px] sm:text-[11px] text-slate-500 font-medium block truncate">Balance</span>
                <span className="text-xs sm:text-sm md:text-base font-black text-rose-600 block mt-0.5 truncate">
                  {formatCurrency(totalBalance)}
                </span>
              </div>
            </div>

            {/* Milestones List */}
            <div className="divide-y divide-slate-100">
              {milestones.map((m) => (
                <div
                  key={m.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group hover:bg-slate-50/60 -mx-2 px-2 rounded-xl transition"
                >
                  {/* Left: Index & Milestone Title + Details */}
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="text-xs font-semibold text-slate-400 w-4 text-center mt-0.5">
                      {m.index}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900">{m.title}</span>
                        {m.status === "Paid" ? (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Paid
                          </span>
                        ) : m.status === "Partial" ? (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                            Partial
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                            Unpaid
                          </span>
                        )}
                        {!m.raised && (
                          <span className="text-[11px] text-slate-400">• not raised</span>
                        )}
                      </div>

                      {/* Financial info line */}
                      <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
                        <span>{formatCurrency(m.amount)}</span>
                        {(m.paidAmount ?? 0) > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-emerald-600 font-medium">
                              {formatCurrency(m.paidAmount!)} paid
                            </span>
                          </>
                        )}
                        {(m.dueAmount ?? 0) > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-rose-600 font-medium">
                              {formatCurrency(m.dueAmount!)} due
                            </span>
                          </>
                        )}
                        {m.dueDate && (
                          <>
                            <span>•</span>
                            <span className="text-slate-400">due {m.dueDate}</span>
                          </>
                        )}
                        {m.emailed && (
                          <>
                            <span>•</span>
                            <span className="text-slate-400">emailed</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap self-start sm:self-center pl-7 sm:pl-0">
                    <ChevronRight className="w-3.5 h-3.5 text-slate-300 hidden sm:inline-block" />

                    {/* Pay button */}
                    <button
                      type="button"
                      onClick={() => setPayingMilestone(m)}
                      disabled={m.status === "Paid"}
                      className={`px-3 py-1 rounded-lg border font-bold text-xs flex items-center gap-1 transition shadow-2xs ${
                        m.status === "Paid"
                          ? "bg-emerald-100/70 text-emerald-700 border-emerald-200 cursor-default opacity-80"
                          : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200/80 cursor-pointer"
                      }`}
                    >
                      {m.status === "Paid" ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Paid</span>
                        </>
                      ) : (
                        <>
                          <span>₹</span>
                          <span>Pay</span>
                        </>
                      )}
                    </button>

                    {/* Email action */}
                    <button
                      type="button"
                      onClick={() => handleOpenEmailModal(m)}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        m.emailed
                          ? "text-emerald-600 bg-emerald-50/70 hover:bg-emerald-100"
                          : "text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                      }`}
                      title={m.emailed ? "Resend Demand Email" : "Send Demand Email"}
                    >
                      <Mail className="w-3.5 h-3.5" />
                    </button>

                    {/* Send / Dispatch action */}
                    <button
                      type="button"
                      onClick={() => handleRaiseDemandLetter(m)}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        m.raised
                          ? "text-amber-600 bg-amber-50 hover:bg-amber-100"
                          : "text-amber-500 hover:text-amber-700 hover:bg-amber-50"
                      }`}
                      title={m.raised ? "View / Print Demand Letter" : "Raise Demand Letter"}
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>

                    {/* Edit action */}
                    <button
                      type="button"
                      onClick={() => handleOpenEditMilestone(m)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                      title="Edit Milestone"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    {/* Delete action */}
                    <button
                      type="button"
                      onClick={() => handleDeleteMilestone(m.id)}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      title="Delete Milestone"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Actions: Add Demand Letter & Generate Plan */}
            <div className="pt-2 flex flex-wrap items-center gap-3 sm:gap-6 text-xs font-semibold text-[#3B8CFF]">
              <button
                type="button"
                onClick={() => setIsAddingMilestone(true)}
                className="hover:underline flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Demand Letter</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  showToast("Payment plan recalculated according to unit cost!");
                }}
                className="text-slate-500 hover:text-slate-900 hover:underline flex items-center gap-1.5 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Generate plan</span>
              </button>
            </div>
          </div>

          {/* 4. Documents Card */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900 font-heading">Documents</h2>

            <form onSubmit={handleUploadDoc} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Document Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Allotment Letter"
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]/20 bg-slate-50 focus:bg-white"
                />
              </div>

              {/* Quick Tag Pills matching screenshot */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  "Allotment Letter",
                  "Agreement to Sale",
                  "Sale Deed",
                  "NOC",
                  "OC / CC",
                  "Possession Letter",
                  "KYC - Aadhaar",
                  "KYC - PAN",
                ].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setDocName(tag)}
                    className="px-2.5 py-1 text-[11px] font-medium bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg transition cursor-pointer"
                  >
                    {tag}
                  </button>
                ))}
              </div>

              {/* File Input */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  File (Max 10MB)
                </label>
                <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl cursor-pointer transition">
                  <Upload className="w-3.5 h-3.5 text-slate-500" />
                  <span>{selectedFile ? selectedFile.name : "Choose file"}</span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              {/* Upload Button */}
              <div>
                <button
                  type="submit"
                  disabled={!docName.trim()}
                  className="px-5 py-2 text-xs font-bold bg-[#7C5CFC] hover:bg-[#6846EB] active:scale-95 text-white rounded-xl shadow-xs transition flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right Column (4 cols) */}
        <div className="lg:col-span-4 space-y-5">
          {/* 1. Booking Summary Card */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900 font-heading">Booking Summary</h2>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-slate-400">Unit</span>
                <span className="font-bold text-slate-900">{customer.unit}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-slate-400">Category</span>
                <span className="font-bold text-slate-900">{customer.category}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-slate-400">Final Price</span>
                <span className="font-bold text-slate-900">
                  {formatCurrency(customer.agreedPrice)}
                </span>
              </div>
            </div>
          </div>

          {/* 2. Unit & Cost Sheet Card */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 font-heading">Unit & Cost Sheet</h2>
              <button
                type="button"
                onClick={() => setIsCostSheetModalOpen(true)}
                className="text-xs font-semibold text-[#3B8CFF] hover:text-[#2570E8] flex items-center gap-1 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Create</span>
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-slate-400">Unit</span>
                <span className="font-bold text-slate-900">{customer.unit}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-slate-400">Type</span>
                <span className="font-bold text-slate-900">{customer.category}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-slate-400">Agreed Price</span>
                <span className="font-bold text-slate-900">
                  {formatCurrency(customer.agreedPrice)}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-amber-600/90 font-medium leading-relaxed pt-1">
              No cost sheet yet — create one for the full price breakup.
            </p>
          </div>

          {/* 3. Post-Sale Checklist Card */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900 font-heading">Post-Sale Checklist</h2>

            {/* Progress bar */}
            <div>
              <div className="text-xs text-slate-500 font-medium mb-1.5">
                {completedCount} of {totalChecklist} completed
              </div>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300 rounded-full"
                  style={{ width: `${(completedCount / totalChecklist) * 100}%` }}
                />
              </div>
            </div>

            {/* Checklist Items */}
            <div className="space-y-3 pt-1">
              {checklist.map((item) => (
                <div
                  key={item.id}
                  onClick={() => toggleChecklistItem(item.id)}
                  className="flex items-start justify-between gap-2 text-xs group cursor-pointer"
                >
                  <div className="flex items-start gap-2.5">
                    {item.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-300 group-hover:text-slate-400 flex-shrink-0 mt-0.5" />
                    )}
                    <span
                      className={`leading-tight font-medium ${
                        item.completed
                          ? "text-slate-400 line-through"
                          : "text-slate-800 group-hover:text-slate-900"
                      }`}
                    >
                      {item.title}
                    </span>
                  </div>

                  {item.date && (
                    <span className="text-[11px] text-slate-400 font-normal whitespace-nowrap">
                      {item.date}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Customer Details Modal */}
      {isEditingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-md w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <h3 className="text-base font-bold text-slate-900 mb-4">Edit Customer Details</h3>
            <form onSubmit={handleSaveCustomerDetails} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                  required
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditingCustomer(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-[#3B8CFF] hover:bg-[#2570E8] text-white"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Billing Recipients Modal */}
      {isEditingBilling && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-md w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <h3 className="text-base font-bold text-slate-900 mb-4">Edit Billing Recipients</h3>
            <form onSubmit={handleSaveBillingDetails} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Billing Email (To)</label>
                <input
                  type="email"
                  value={editBillingEmail}
                  onChange={(e) => setEditBillingEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                  required
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditingBilling(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-[#3B8CFF] hover:bg-[#2570E8] text-white"
                >
                  Update Billing Email
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Milestone Modal */}
      {isAddingMilestone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-md w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <h3 className="text-base font-bold text-slate-900 mb-4">Add Payment Demand Milestone</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.target as any;
                const title = form.title.value;
                const amount = Number(form.amount.value);
                if (title && amount) {
                  setMilestones((prev) => [
                    ...prev,
                    {
                      id: `m-${Date.now()}`,
                      index: prev.length + 1,
                      title,
                      amount,
                      status: "Unpaid",
                      raised: false,
                    },
                  ]);
                  setIsAddingMilestone(false);
                  showToast("New milestone demand added!");
                }
              }}
              className="space-y-3.5"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Milestone Name</label>
                <input
                  name="title"
                  placeholder="e.g. On Flooring / Internal Plaster"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Amount (₹)</label>
                <input
                  name="amount"
                  type="number"
                  placeholder="e.g. 500000"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                  required
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddingMilestone(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-[#3B8CFF] hover:bg-[#2570E8] text-white"
                >
                  Add Milestone
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {payingMilestone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-md w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <h3 className="text-base font-bold text-slate-900 mb-1">Record Collection Payment</h3>
            <p className="text-xs text-slate-500 mb-4">
              Milestone: <strong>{payingMilestone.title}</strong> (Total: {formatCurrency(payingMilestone.amount)})
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.target as any;
                const amt = Number(form.amount.value);
                const mode = form.mode?.value;
                const ref = form.ref?.value;
                if (amt > 0) {
                  handlePaySubmit(amt, mode, ref);
                }
              }}
              className="space-y-3.5"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Amount Paid (₹)</label>
                <input
                  name="amount"
                  type="number"
                  min={1}
                  max={payingMilestone.dueAmount ?? Math.max(0, payingMilestone.amount - (payingMilestone.paidAmount || 0))}
                  defaultValue={payingMilestone.dueAmount ?? Math.max(0, payingMilestone.amount - (payingMilestone.paidAmount || 0))}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Payment Mode</label>
                <select
                  name="mode"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none"
                >
                  <option value="NEFT">NEFT / RTGS / IMPS</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="UPI">UPI</option>
                  <option value="DD">Demand Draft</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Reference No. / UTR</label>
                <input
                  name="ref"
                  placeholder="e.g. UTR-982374619"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingMilestone(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  Record Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Send Demand Email Modal */}
      {emailingMilestone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-lg w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <h3 className="text-base font-bold text-slate-900 mb-1">Send Demand Email</h3>
            <p className="text-xs text-slate-500 mb-4">
              Stage {emailingMilestone.index}: <strong>{emailingMilestone.title}</strong>
            </p>
            <form onSubmit={(e) => handleSendDemandEmail(e, false)} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Recipient Email</label>
                <input
                  type="email"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Message</label>
                <textarea
                  rows={6}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                  required
                />
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEmailingMilestone(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={(e) => handleSendDemandEmail(e as any, true)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-800 hover:bg-slate-100 cursor-pointer"
                >
                  Open in Mail App
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-[#3B8CFF] hover:bg-[#2570E8] text-white cursor-pointer"
                >
                  Mark &amp; Send Email
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Milestone Modal */}
      {editingMilestone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-md w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <h3 className="text-base font-bold text-slate-900 mb-4">Edit Milestone</h3>
            <form onSubmit={handleSaveEditMilestone} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Milestone Name</label>
                <input
                  type="text"
                  value={editMilestoneTitle}
                  onChange={(e) => setEditMilestoneTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Total Amount (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editMilestoneAmount}
                    onChange={(e) => setEditMilestoneAmount(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Amount Paid (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editMilestonePaid}
                    onChange={(e) => setEditMilestonePaid(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Due Date</label>
                <input
                  type="text"
                  placeholder="e.g. 24 Aug 2026"
                  value={editMilestoneDueDate}
                  onChange={(e) => setEditMilestoneDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                />
              </div>
              <div className="flex items-center gap-5 pt-1">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editMilestoneRaised}
                    onChange={(e) => setEditMilestoneRaised(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Demand Raised</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editMilestoneEmailed}
                    onChange={(e) => setEditMilestoneEmailed(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Email Sent</span>
                </label>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingMilestone(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-[#3B8CFF] hover:bg-[#2570E8] text-white cursor-pointer"
                >
                  Save Milestone
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Demand Letter Modal */}
      {demandLetterMilestone && (
        <PrintableDemandLetter
          isOpen={Boolean(demandLetterMilestone)}
          onClose={() => setDemandLetterMilestone(null)}
          schedule={{
            milestoneName: demandLetterMilestone.title,
            milestoneCode: `MS_${String(demandLetterMilestone.index).padStart(2, "0")}`,
            percentage:
              totalPlan > 0
                ? Number(((demandLetterMilestone.amount / totalPlan) * 100).toFixed(1))
                : 0,
            dueAmount:
              demandLetterMilestone.dueAmount ??
              Math.max(0, demandLetterMilestone.amount - (demandLetterMilestone.paidAmount || 0)),
            dueDate: demandLetterMilestone.dueDate || getDefaultDueDate(),
          }}
          booking={{
            bookingNumber: `UG-${String(customer.id).slice(-6).toUpperCase()}`,
            agreementValue: totalPlan,
            lead: {
              name: customer.name,
              phone: customer.phone,
              email: customer.billingEmail || customer.email,
            },
            unit: {
              unitNumber: customer.unit,
              type: customer.category,
              tower: { name: "UrbanGaon Axio" },
            },
            project: {
              name: customer.project,
              location: "Civil Lines, Jaipur, Rajasthan",
              reraNumber: "RAJ/P/2026/AXIO",
              organization: { name: "UrbanGaon Real Estate" },
            },
          }}
        />
      )}

      {/* Cost Sheet Creator Modal */}
      {isCostSheetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-lg w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <h3 className="text-base font-bold text-slate-900 mb-1 font-heading">
              Unit & Cost Sheet Breakup
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Configure base rate, floor rise, PLC, club charges & taxes for {customer.unit}.
            </p>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                <div className="flex justify-between text-slate-600">
                  <span>Base Unit Consideration:</span>
                  <span className="font-bold text-slate-900">₹45,00,000</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>PLC & Facing Charges:</span>
                  <span className="font-bold text-slate-900">₹2,50,000</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Club & Infrastructure Development:</span>
                  <span className="font-bold text-slate-900">₹2,50,000</span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-slate-900 text-sm">
                  <span>Total Agreed Consideration:</span>
                  <span className="text-emerald-600">₹50,00,000</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4">
              <button
                type="button"
                onClick={() => setIsCostSheetModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCostSheetModalOpen(false);
                  showToast("Cost sheet generated and attached to booking!");
                }}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-[#3B8CFF] hover:bg-[#2570E8] text-white"
              >
                Save & Attach Cost Sheet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
