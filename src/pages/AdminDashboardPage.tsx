import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Ban,
  BarChart3,
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  Edit3,
  FileText,
  Layers,
  LogOut,
  MapPin,
  Menu,
  Plus,
  Power,
  Receipt,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  Shield,
  Ticket,
  TrainFront,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { RailEmblem } from '../components/RailEmblem';
import { useToast } from '../components/ToastProvider';
import { BookingDetailDrawer } from '../components/admin/BookingDetailDrawer';
import { TrainEditorModal, TrainEditorPayload } from '../components/admin/TrainEditorModal';
import { localizeStation } from '../data/railwayData';
import {
  AdminOverviewData,
  ConfirmedBooking,
  JourneyStatus,
  Language,
  PassengerUser,
  RefundRequest,
  ServiceAlert,
  ServiceAlertSeverity,
  SystemSettings,
  TrainItem,
} from '../types';
import { apiFetch } from '../utils/bookingUtils';

interface AdminDashboardPageProps {
  language: Language;
  currentUser: PassengerUser;
  onLogout: () => void;
  onToggleLanguage: (lang: Language) => void;
}

type AdminTab = 'overview' | 'trains' | 'bookings' | 'operations' | 'users' | 'audit';

interface ConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  variant: 'danger' | 'primary';
  action: () => Promise<void>;
}

export function AdminDashboardPage({
  language,
  currentUser,
  onLogout,
  onToggleLanguage,
}: AdminDashboardPageProps) {
  const isBn = language === 'bn';
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [adminData, setAdminData] = useState<AdminOverviewData | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<SystemSettings | null>(null);

  // Confirm modal & busy state
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Train & Station states
  const [trainSearch, setTrainSearch] = useState('');
  const [trainActiveFilter, setTrainActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [trainEditorOpen, setTrainEditorOpen] = useState(false);
  const [editingTrain, setEditingTrain] = useState<TrainItem | null>(null);
  const [trainSaving, setTrainSaving] = useState(false);
  const [newStationName, setNewStationName] = useState('');

  // Bookings & Refunds states
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<string>('ALL');
  const [selectedBooking, setSelectedBooking] = useState<ConfirmedBooking | null>(null);
  const [bookingBusy, setBookingBusy] = useState(false);

  // Operations & Alerts states
  const [opsDrafts, setOpsDrafts] = useState<
    Record<string, { status: JourneyStatus; delayMinutes: number; platform: string }>
  >({});
  const [alertDraft, setAlertDraft] = useState<{
    id?: string;
    title: string;
    message: string;
    severity: ServiceAlertSeverity;
    trainSlug: string;
    station: string;
  }>({
    title: '',
    message: '',
    severity: 'warning',
    trainSlug: '',
    station: '',
  });
  const [alertSaving, setAlertSaving] = useState(false);

  // Users & Staff states
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'staff' | 'passenger' | 'admin'>('all');
  const [staffEditDrafts, setStaffEditDrafts] = useState<
    Record<string, { assignedStation: string; employeeId: string }>
  >({});

  // Audit filter
  const [auditSearch, setAuditSearch] = useState('');
  const [auditRoleFilter, setAuditRoleFilter] = useState<'all' | 'admin' | 'staff' | 'passenger'>('all');

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<AdminOverviewData>('/api/admin/overview', {}, currentUser.token);
      setAdminData(res);
      setSettingsDraft(res.settings);

      const nextOps: Record<
        string,
        { status: JourneyStatus; delayMinutes: number; platform: string }
      > = {};
      for (const tr of res.trains) {
        nextOps[tr.id] = {
          status: tr.status || 'On Time',
          delayMinutes: tr.delayMinutes ?? 0,
          platform: tr.platform || 'Platform 1',
        };
      }
      setOpsDrafts(nextOps);

      const nextStaffDrafts: Record<string, { assignedStation: string; employeeId: string }> = {};
      for (const u of res.users) {
        if (u.id) {
          nextStaffDrafts[u.id] = {
            assignedStation: u.assignedStation || '',
            employeeId: u.employeeId || '',
          };
        }
      }
      setStaffEditDrafts(nextStaffDrafts);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load admin overview.';
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  }, [currentUser.token, showToast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const executeConfirm = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.action();
      setConfirmState(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  // ==================== TRAIN & STATION HANDLERS ====================
  const handleSaveTrain = async (payload: TrainEditorPayload, editTrainId?: string) => {
    setTrainSaving(true);
    try {
      if (editTrainId) {
        await apiFetch(
          `/api/admin/trains/${encodeURIComponent(editTrainId)}`,
          { method: 'PUT', body: JSON.stringify(payload) },
          currentUser.token
        );
        showToast(
          'success',
          isBn ? `ট্রেন #${payload.number} হালনাগাদ হয়েছে।` : `Updated train #${payload.number} (${payload.name}).`
        );
      } else {
        await apiFetch(
          '/api/admin/trains',
          { method: 'POST', body: JSON.stringify(payload) },
          currentUser.token
        );
        showToast(
          'success',
          isBn ? `নতুন ট্রেন #${payload.number} যুক্ত হয়েছে।` : `Created train #${payload.number} (${payload.name}).`
        );
      }
      setTrainEditorOpen(false);
      setEditingTrain(null);
      await loadAdminData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to save train.');
    } finally {
      setTrainSaving(false);
    }
  };

  const requestToggleTrainActive = (train: TrainItem) => {
    const currentlyActive = train.isActive !== false;
    if (!currentlyActive) {
      void (async () => {
        try {
          await apiFetch(
            `/api/admin/trains/${encodeURIComponent(train.id)}/active`,
            { method: 'PATCH', body: JSON.stringify({ isActive: true }) },
            currentUser.token
          );
          showToast('success', `${train.name} is now active.`);
          loadAdminData();
        } catch (err) {
          showToast('error', err instanceof Error ? err.message : 'Failed to activate train.');
        }
      })();
      return;
    }

    setConfirmState({
      title: isBn ? `ট্রেন নিষ্ক্রিয় করবেন?` : `Deactivate ${train.name}?`,
      description: isBn
        ? `#${train.number} ${train.nameBn} পাবলিক সার্চ ও টিকিট বুকিং থেকে লুকানো হবে।`
        : `Train #${train.number} will be hidden from public search and new bookings until reactivated.`,
      confirmLabel: isBn ? 'নিষ্ক্রিয় করুন' : 'Deactivate Train',
      variant: 'danger',
      action: async () => {
        try {
          await apiFetch(
            `/api/admin/trains/${encodeURIComponent(train.id)}/active`,
            { method: 'PATCH', body: JSON.stringify({ isActive: false }) },
            currentUser.token
          );
          showToast('success', isBn ? 'ট্রেন নিষ্ক্রিয় করা হয়েছে।' : `${train.name} deactivated.`);
          await loadAdminData();
        } catch (err) {
          showToast('error', err instanceof Error ? err.message : 'Unable to deactivate train.');
        }
      },
    });
  };

  const requestDeleteTrain = (train: TrainItem) => {
    setConfirmState({
      title: isBn ? 'ট্রেন স্থায়ীভাবে মুছবেন?' : `Delete #${train.number} ${train.name}?`,
      description: isBn
        ? 'এই ট্রেনটি লাইভ ফ্লিট থেকে মুছে ফেলা হবে। বিদ্যমান বুকিং রেকর্ড সংরক্ষিত থাকবে।'
        : 'This removes the train from live schedules permanently. Historical bookings remain intact.',
      confirmLabel: isBn ? 'মুছে ফেলুন' : 'Delete Train',
      variant: 'danger',
      action: async () => {
        try {
          await apiFetch(
            `/api/admin/trains/${encodeURIComponent(train.id)}`,
            { method: 'DELETE' },
            currentUser.token
          );
          showToast('success', isBn ? 'ট্রেন মুছে ফেলা হয়েছে।' : `Deleted train ${train.name}.`);
          await loadAdminData();
        } catch (err) {
          showToast('error', err instanceof Error ? err.message : 'Unable to delete train.');
        }
      },
    });
  };

  const handleAddStation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStationName.trim()) return;
    try {
      await apiFetch(
        '/api/admin/stations',
        { method: 'POST', body: JSON.stringify({ name: newStationName.trim() }) },
        currentUser.token
      );
      setNewStationName('');
      showToast('success', isBn ? 'নতুন স্টেশন যুক্ত হয়েছে।' : 'Station added to directory.');
      loadAdminData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to add station.');
    }
  };

  const requestDeleteStation = (stationName: string) => {
    setConfirmState({
      title: isBn ? `স্টেশন মুছবেন?` : `Remove Station "${stationName}"?`,
      description: isBn
        ? 'স্টেশনটি রেলওয়ে স্টেশন তালিকা থেকে সরিয়ে ফেলা হবে।'
        : 'This removes the station from the search & registration station directory.',
      confirmLabel: isBn ? 'স্টেশন মুছুন' : 'Remove Station',
      variant: 'danger',
      action: async () => {
        try {
          await apiFetch(
            `/api/admin/stations/${encodeURIComponent(stationName)}`,
            { method: 'DELETE' },
            currentUser.token
          );
          showToast('success', isBn ? 'স্টেশন মুছে ফেলা হয়েছে।' : `Removed station ${stationName}.`);
          await loadAdminData();
        } catch (err) {
          showToast('error', err instanceof Error ? err.message : 'Unable to remove station.');
        }
      },
    });
  };

  // ==================== BOOKINGS & REFUNDS HANDLERS ====================
  const requestRefundBooking = (booking: ConfirmedBooking) => {
    const pct = adminData?.settings.refundPercentage ?? 85;
    setConfirmState({
      title: isBn ? `টিকিট বাতিল ও রিফান্ড (${booking.pnr})` : `Cancel & Refund ${booking.pnr}?`,
      description: isBn
        ? `${booking.passengerName}-এর টিকিট বাতিল করে আসন (${booking.seats.join(', ')}) মুক্ত করা হবে ও ${pct}% রিফান্ড প্রসেস হবে।`
        : `Cancels booking for ${booking.passengerName}, releases seats (${booking.seats.join(', ')}), and processes a ${pct}% refund.`,
      confirmLabel: isBn ? 'রিফান্ড নিশ্চিত করুন' : 'Confirm Refund',
      variant: 'danger',
      action: async () => {
        setBookingBusy(true);
        try {
          const res = await apiFetch<{ booking: ConfirmedBooking }>(
            `/api/admin/bookings/${encodeURIComponent(booking.pnr)}/refund`,
            { method: 'POST' },
            currentUser.token
          );
          showToast('success', `Refunded PNR ${res.booking.pnr}.`);
          setSelectedBooking(res.booking);
          await loadAdminData();
        } catch (err) {
          showToast('error', err instanceof Error ? err.message : 'Refund failed.');
        } finally {
          setBookingBusy(false);
        }
      },
    });
  };

  const requestDeleteBooking = (booking: ConfirmedBooking) => {
    setConfirmState({
      title: isBn ? `বুকিং রেকর্ড মুছবেন?` : `Delete Booking ${booking.pnr}?`,
      description: isBn
        ? 'এই বুকিং ও সংশ্লিষ্ট লেনদেন স্থায়ীভাবে মুছে ফেলা হবে এবং সংরক্ষিত আসন মুক্ত হবে।'
        : 'Permanently removes this booking and linked transaction record, freeing reserved seats.',
      confirmLabel: isBn ? 'স্থায়ীভাবে মুছুন' : 'Delete Booking',
      variant: 'danger',
      action: async () => {
        setBookingBusy(true);
        try {
          await apiFetch(
            `/api/admin/bookings/${encodeURIComponent(booking.pnr)}`,
            { method: 'DELETE' },
            currentUser.token
          );
          showToast('success', `Deleted booking ${booking.pnr}.`);
          setSelectedBooking(null);
          await loadAdminData();
        } catch (err) {
          showToast('error', err instanceof Error ? err.message : 'Delete failed.');
        } finally {
          setBookingBusy(false);
        }
      },
    });
  };

  const requestResolveRefundReq = (reqItem: RefundRequest, nextStatus: 'refunded' | 'rejected') => {
    setConfirmState({
      title:
        nextStatus === 'refunded'
          ? `Approve & Refund ${reqItem.pnr}?`
          : `Reject Refund Request (${reqItem.pnr})?`,
      description:
        nextStatus === 'refunded'
          ? `Approving will cancel ticket ${reqItem.pnr} and issue ৳${reqItem.amount} refund to ${reqItem.passengerName}.`
          : `Reject refund request submitted by ${reqItem.requestedBy} for ${reqItem.pnr}.`,
      confirmLabel: nextStatus === 'refunded' ? 'Approve & Refund' : 'Reject Request',
      variant: 'danger',
      action: async () => {
        try {
          await apiFetch(
            `/api/admin/refund-requests/${encodeURIComponent(reqItem.id)}`,
            { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) },
            currentUser.token
          );
          showToast(
            'success',
            nextStatus === 'refunded'
              ? `Refund processed for ${reqItem.pnr}.`
              : `Rejected refund request ${reqItem.pnr}.`
          );
          await loadAdminData();
        } catch (err) {
          showToast('error', err instanceof Error ? err.message : 'Unable to process request.');
        }
      },
    });
  };

  const requestDeleteRefundReq = (reqItem: RefundRequest) => {
    setConfirmState({
      title: `Delete Refund Request (${reqItem.pnr})?`,
      description: 'Removes this refund request record from the queue.',
      confirmLabel: 'Delete',
      variant: 'danger',
      action: async () => {
        try {
          await apiFetch(
            `/api/admin/refund-requests/${encodeURIComponent(reqItem.id)}`,
            { method: 'DELETE' },
            currentUser.token
          );
          showToast('success', 'Refund request deleted.');
          await loadAdminData();
        } catch (err) {
          showToast('error', err instanceof Error ? err.message : 'Unable to delete refund request.');
        }
      },
    });
  };

  // ==================== OPERATIONS & ALERTS HANDLERS ====================
  const handleSaveTrainOps = async (trainId: string) => {
    const draft = opsDrafts[trainId];
    if (!draft) return;
    try {
      await apiFetch(
        `/api/admin/trains/${encodeURIComponent(trainId)}/operations`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: draft.status,
            delayMinutes: Number(draft.delayMinutes) || 0,
            platform: draft.platform.trim() || 'Platform 1',
          }),
        },
        currentUser.token
      );
      showToast('success', isBn ? 'অপারেশন তথ্য সংরক্ষিত হয়েছে।' : 'Train operations updated.');
      loadAdminData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to update train operations.');
    }
  };

  const handleSaveAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alertDraft.title.trim() || !alertDraft.message.trim()) return;
    setAlertSaving(true);
    try {
      const selectedTrain = adminData?.trains.find((t) => t.id === alertDraft.trainSlug);
      const body = {
        title: alertDraft.title.trim(),
        message: alertDraft.message.trim(),
        severity: alertDraft.severity,
        trainSlug: alertDraft.trainSlug || undefined,
        trainNumber: selectedTrain?.number || undefined,
        station: alertDraft.station || undefined,
      };
      if (alertDraft.id) {
        await apiFetch(
          `/api/admin/alerts/${encodeURIComponent(alertDraft.id)}`,
          { method: 'PATCH', body: JSON.stringify(body) },
          currentUser.token
        );
        showToast('success', isBn ? 'সার্ভিস অ্যালার্ট হালনাগাদ হয়েছে।' : 'Service alert updated.');
      } else {
        await apiFetch(
          '/api/admin/alerts',
          { method: 'POST', body: JSON.stringify(body) },
          currentUser.token
        );
        showToast('success', isBn ? 'নতুন সার্ভিস অ্যালার্ট প্রকাশিত হয়েছে।' : 'Service alert published.');
      }
      setAlertDraft({ title: '', message: '', severity: 'warning', trainSlug: '', station: '' });
      await loadAdminData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to save service alert.');
    } finally {
      setAlertSaving(false);
    }
  };

  const handleToggleAlertStatus = async (alert: ServiceAlert) => {
    const nextStatus = alert.status === 'active' ? 'resolved' : 'active';
    try {
      await apiFetch(
        `/api/admin/alerts/${encodeURIComponent(alert.id)}`,
        { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) },
        currentUser.token
      );
      showToast(
        'success',
        nextStatus === 'resolved' ? 'Alert marked resolved.' : 'Alert reopened.'
      );
      loadAdminData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to update alert.');
    }
  };

  const requestDeleteAlert = (alert: ServiceAlert) => {
    setConfirmState({
      title: `Delete Alert "${alert.title}"?`,
      description: 'Permanently removes this service notice.',
      confirmLabel: 'Delete Alert',
      variant: 'danger',
      action: async () => {
        try {
          await apiFetch(
            `/api/admin/alerts/${encodeURIComponent(alert.id)}`,
            { method: 'DELETE' },
            currentUser.token
          );
          showToast('success', 'Service alert deleted.');
          await loadAdminData();
        } catch (err) {
          showToast('error', err instanceof Error ? err.message : 'Unable to delete alert.');
        }
      },
    });
  };

  // ==================== USERS & STAFF HANDLERS ====================
  const requestToggleBlockUser = (user: PassengerUser) => {
    if (!user.id) return;
    const currentlyBlocked = Boolean(user.isBlocked);
    setConfirmState({
      title: currentlyBlocked
        ? `Unblock ${user.name}?`
        : `Suspend / Block ${user.name}?`,
      description: currentlyBlocked
        ? `Restores portal sign-in and booking access for ${user.email}.`
        : `Blocks ${user.email} (${user.role}) from accessing the railway platform.`,
      confirmLabel: currentlyBlocked ? 'Unblock Account' : 'Block Account',
      variant: currentlyBlocked ? 'primary' : 'danger',
      action: async () => {
        try {
          await apiFetch(
            `/api/admin/users/${encodeURIComponent(user.id!)}/block`,
            { method: 'PATCH', body: JSON.stringify({ isBlocked: !currentlyBlocked }) },
            currentUser.token
          );
          showToast(
            'success',
            currentlyBlocked ? `${user.name} unblocked.` : `${user.name} blocked.`
          );
          await loadAdminData();
        } catch (err) {
          showToast('error', err instanceof Error ? err.message : 'Unable to update user.');
        }
      },
    });
  };

  const handleSaveStaffProfile = async (userId: string) => {
    const draft = staffEditDrafts[userId];
    if (!draft) return;
    try {
      await apiFetch(
        `/api/admin/users/${encodeURIComponent(userId)}/profile`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            assignedStation: draft.assignedStation,
            employeeId: draft.employeeId,
          }),
        },
        currentUser.token
      );
      showToast('success', isBn ? 'স্টাফ তথ্য সংরক্ষিত হয়েছে।' : 'Staff station & ID updated.');
      loadAdminData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to update staff info.');
    }
  };

  const requestDeleteUser = (user: PassengerUser) => {
    if (!user.id) return;
    setConfirmState({
      title: `Delete Account (${user.name})?`,
      description: `Permanently deletes ${user.email} (${user.role}). Any trains assigned to this staff operator will become unassigned.`,
      confirmLabel: 'Delete Account',
      variant: 'danger',
      action: async () => {
        try {
          await apiFetch(
            `/api/admin/users/${encodeURIComponent(user.id!)}`,
            { method: 'DELETE' },
            currentUser.token
          );
          showToast('success', `Deleted account ${user.email}.`);
          await loadAdminData();
        } catch (err) {
          showToast('error', err instanceof Error ? err.message : 'Unable to delete account.');
        }
      },
    });
  };

  const handleAssignStaff = async (trainId: string, staffId: string) => {
    try {
      await apiFetch(
        `/api/admin/trains/${encodeURIComponent(trainId)}/assign-staff`,
        { method: 'PATCH', body: JSON.stringify({ staffId: staffId || null }) },
        currentUser.token
      );
      showToast('success', isBn ? 'স্টাফ দায়িত্ব হালনাগাদ হয়েছে।' : 'Train staff assignment updated.');
      loadAdminData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to assign staff.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsDraft) return;
    try {
      await apiFetch(
        '/api/admin/settings',
        { method: 'PATCH', body: JSON.stringify(settingsDraft) },
        currentUser.token
      );
      showToast('success', isBn ? 'সিস্টেম নীতিমালা সংরক্ষিত হয়েছে।' : 'System rules updated.');
      loadAdminData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to save settings.');
    }
  };

  // ==================== FILTERED LISTS & CSV EXPORT ====================
  const filteredTrains = useMemo(() => {
    if (!adminData) return [];
    const q = trainSearch.trim().toLowerCase();
    return adminData.trains.filter((t) => {
      const isAct = t.isActive !== false;
      if (trainActiveFilter === 'active' && !isAct) return false;
      if (trainActiveFilter === 'inactive' && isAct) return false;
      if (!q) return true;
      return (
        t.number.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.nameBn.toLowerCase().includes(q) ||
        t.from.toLowerCase().includes(q) ||
        t.to.toLowerCase().includes(q)
      );
    });
  }, [adminData, trainSearch, trainActiveFilter]);

  const filteredBookings = useMemo(() => {
    if (!adminData) return [];
    const q = bookingSearch.trim().toLowerCase();
    return adminData.bookings.filter((b) => {
      if (bookingStatusFilter !== 'ALL' && b.bookingStatus !== bookingStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        b.pnr.toLowerCase().includes(q) ||
        b.passengerName.toLowerCase().includes(q) ||
        b.passengerPhone.toLowerCase().includes(q) ||
        b.passengerEmail.toLowerCase().includes(q) ||
        b.train.name.toLowerCase().includes(q) ||
        b.train.number.toLowerCase().includes(q)
      );
    });
  }, [adminData, bookingSearch, bookingStatusFilter]);

  const filteredUsers = useMemo(() => {
    if (!adminData) return [];
    const q = userSearch.trim().toLowerCase();
    return adminData.users.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.employeeId || '').toLowerCase().includes(q) ||
        (u.assignedStation || '').toLowerCase().includes(q)
      );
    });
  }, [adminData, userSearch, userRoleFilter]);

  const filteredAudits = useMemo(() => {
    if (!adminData) return [];
    const q = auditSearch.trim().toLowerCase();
    return adminData.auditLogs.filter((l) => {
      if (auditRoleFilter !== 'all' && l.actorRole !== auditRoleFilter) return false;
      if (!q) return true;
      return (
        l.actorName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q) ||
        (l.summary || '').toLowerCase().includes(q)
      );
    });
  }, [adminData, auditSearch, auditRoleFilter]);

  const exportBookingsCsv = () => {
    if (!filteredBookings.length) return;
    const headers = [
      'PNR',
      'Status',
      'Train',
      'Route',
      'Date',
      'Class',
      'Coach',
      'Seats',
      'Passenger',
      'Phone',
      'Email',
      'Gateway',
      'TransactionID',
      'Fare_BDT',
    ];
    const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = filteredBookings.map((b) =>
      [
        b.pnr,
        b.bookingStatus,
        `#${b.train.number} ${b.train.name}`,
        `${b.fromStation || b.train.from} -> ${b.toStation || b.train.to}`,
        b.date,
        b.seatClass,
        b.coach,
        b.seats.join(' '),
        b.passengerName,
        b.passengerPhone,
        b.passengerEmail,
        b.paymentMethod.toUpperCase(),
        b.transactionId || '',
        b.totalFare,
      ]
        .map(escape)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `railway-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', `Exported ${filteredBookings.length} booking records.`);
  };

  const navItems: Array<{
    id: AdminTab;
    label: string;
    labelBn: string;
    icon: typeof BarChart3;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', labelBn: 'সারসংক্ষেপ', icon: BarChart3 },
    { id: 'trains', label: 'Trains & Routes', labelBn: 'ট্রেন ও স্টেশন', icon: TrainFront },
    {
      id: 'bookings',
      label: 'Bookings & Refunds',
      labelBn: 'বুকিং ও রিফান্ড',
      icon: Ticket,
      badge: adminData?.kpis.pendingRefunds || undefined,
    },
    {
      id: 'operations',
      label: 'Operations & Alerts',
      labelBn: 'অপারেশন ও সতর্কতা',
      icon: Bell,
      badge: adminData?.kpis.activeAlerts || undefined,
    },
    { id: 'users', label: 'Staff & Access', labelBn: 'স্টাফ ও ব্যবহারকারী', icon: Users },
    { id: 'audit', label: 'Audit & Policy', labelBn: 'অডিট ও নীতিমালা', icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-[#F5F3EC] text-[#062A18] flex flex-col">
      {/* Persistent Top Command Header */}
      <header className="sticky top-0 z-30 h-16 bg-[#071A11] text-white border-b border-[#E4C28E]/20 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 rounded-lg text-white/80 hover:bg-white/10 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <RailEmblem variant="white" className="w-8 h-9 shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-serif text-base sm:text-lg font-bold whitespace-nowrap truncate">
                {isBn ? 'রেলওয়ে অ্যাডমিন কনসোল' : 'Railway Admin Command'}
              </span>
              <span className="hidden sm:inline-block text-[11px] font-bold px-2 py-0.5 rounded bg-[#C8462E] text-white whitespace-nowrap">
                {isBn ? 'সিস্টেম অ্যাডমিন' : 'System Admin'}
              </span>
            </div>
            <span className="block text-[11px] text-[#E4C28E] truncate">
              {currentUser.name} · {currentUser.email}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {adminData && (
            <span
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border whitespace-nowrap ${
                adminData.mongoConnected
                  ? 'bg-emerald-950/70 border-emerald-400/35 text-emerald-200'
                  : 'bg-amber-950/70 border-amber-400/35 text-amber-200'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>
                {adminData.mongoConnected
                  ? isBn
                    ? 'MongoDB যুক্ত'
                    : 'MongoDB Connected'
                  : isBn
                  ? 'ইন-মেমরি মোড'
                  : 'Memory Fallback'}
              </span>
            </span>
          )}

          <button
            type="button"
            onClick={loadAdminData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>

          <div className="flex items-center bg-white/10 rounded-lg p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => onToggleLanguage('en')}
              className={`px-2 py-1 rounded-md font-bold cursor-pointer ${
                language === 'en' ? 'bg-[#E4C28E] text-[#062A18]' : 'text-white/80'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onToggleLanguage('bn')}
              className={`px-2 py-1 rounded-md font-bold cursor-pointer ${
                language === 'bn' ? 'bg-[#E4C28E] text-[#062A18]' : 'text-white/80'
              }`}
            >
              বাংলা
            </button>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C8462E] hover:bg-[#AE3923] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isBn ? 'লগআউট' : 'Sign Out'}</span>
          </button>
        </div>
      </header>

      {/* Mobile & Tablet Horizontal Nav */}
      <div className="lg:hidden bg-white border-b border-[#0B3B24]/12 px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#062A18] text-white'
                  : 'text-[#4A5D52] hover:bg-[#F5F3EC]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isBn ? item.labelBn : item.label}</span>
              {item.badge ? (
                <span className="px-1.5 py-0.2 rounded bg-[#C8462E] text-white text-[10px] font-mono tabular-nums">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Main Workspace Container */}
      <div className="flex-1 flex relative">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={`hidden lg:flex flex-col bg-white border-r border-[#0B3B24]/12 shrink-0 transition-all duration-200 ${
            sidebarCollapsed ? 'w-[72px]' : 'w-64'
          }`}
        >
          <div className="p-3 flex-1 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  title={isBn ? item.labelBn : item.label}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#062A18] text-white'
                      : 'text-[#314A3D] hover:bg-[#F5F3EC]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#E4C28E]' : 'text-[#4A5D52]'}`} />
                    {!sidebarCollapsed && (
                      <span className="truncate whitespace-nowrap">
                        {isBn ? item.labelBn : item.label}
                      </span>
                    )}
                  </span>
                  {!sidebarCollapsed && item.badge ? (
                    <span className="px-1.5 py-0.5 rounded bg-[#C8462E] text-white text-[10px] font-mono tabular-nums">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="p-3 border-t border-[#0B3B24]/10">
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#F5F3EC] hover:bg-[#EBE7DA] text-xs font-semibold text-[#062A18] cursor-pointer"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <>
                  <ChevronLeft className="w-4 h-4" />
                  <span>{isBn ? 'সংকুচিত করুন' : 'Collapse Sidebar'}</span>
                </>
              )}
            </button>
          </div>
        </aside>

        {/* Mobile Drawer Overlay */}
        {mobileMenuOpen && (
          <div
            className="lg:hidden fixed inset-0 z-40 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div
              className="w-64 h-full bg-white p-4 space-y-2"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#0B3B24]/10">
                <span className="font-serif font-bold text-[#062A18]">
                  {isBn ? 'নেভিগেশন' : 'Admin Navigation'}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg text-[#4A5D52] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      active ? 'bg-[#062A18] text-white' : 'text-[#314A3D] hover:bg-[#F5F3EC]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      <span>{isBn ? item.labelBn : item.label}</span>
                    </span>
                    {item.badge ? (
                      <span className="px-1.5 py-0.5 rounded bg-[#C8462E] text-white text-[10px] font-mono">
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Viewport Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto w-full space-y-6">
          {/* Loading Skeleton */}
          {loading && !adminData && (
            <div className="space-y-6 animate-pulse">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div key={n} className="h-24 rounded-xl bg-white border border-[#0B3B24]/10" />
                ))}
              </div>
              <div className="h-80 rounded-xl bg-white border border-[#0B3B24]/10" />
            </div>
          )}

          {adminData && (
            <>
              {/* ==================== TAB 1: EXECUTIVE OVERVIEW ==================== */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="font-serif text-2xl font-bold text-[#062A18]">
                        {isBn ? 'এক্সিকিউটিভ অপারেশন ওভারভিউ' : 'Executive Operations Overview'}
                      </h1>
                      <p className="text-xs text-[#4A5D52]">
                        {isBn
                          ? 'বাংলাদেশ রেলওয়ে রাজস্ব, ফ্লিট ও আসন চাহিদার রিয়েল-টাইম বিশ্লেষণ'
                          : 'Real-time revenue, booking throughput, seat occupancy, and fleet readiness'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTrain(null);
                          setTrainEditorOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062A18] hover:bg-[#0B5A34] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isBn ? 'নতুন ট্রেন' : 'Add Train'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('operations')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0B3B24]/20 bg-white hover:bg-[#FAF9F4] text-[#062A18] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <Bell className="w-3.5 h-3.5 text-[#C8462E]" />
                        <span>{isBn ? 'সতর্কতা প্রকাশ' : 'Publish Alert'}</span>
                      </button>
                    </div>
                  </div>

                  {/* 5 KPI Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
                    <div className="bg-white rounded-xl p-4 sm:p-5 border border-[#0B3B24]/12">
                      <span className="text-[11px] font-semibold text-[#6A7D72]">
                        {isBn ? 'নিশ্চিত রাজস্ব' : 'Confirmed Revenue'}
                      </span>
                      <p className="font-serif text-2xl sm:text-3xl font-bold text-[#062A18] mt-1 tabular-nums">
                        ৳{adminData.kpis.totalRevenue.toLocaleString()}
                      </p>
                      <span className="text-[11px] text-[#4A5D52] block mt-1 tabular-nums">
                        {adminData.kpis.confirmedBookings} {isBn ? 'টি টিকিট' : 'settled tickets'}
                      </span>
                    </div>

                    <div className="bg-white rounded-xl p-4 sm:p-5 border border-[#0B3B24]/12">
                      <span className="text-[11px] font-semibold text-[#6A7D72]">
                        {isBn ? 'মোট বুকিং' : 'Total Bookings'}
                      </span>
                      <p className="font-serif text-2xl sm:text-3xl font-bold text-[#062A18] mt-1 tabular-nums">
                        {adminData.kpis.confirmedBookings} / {adminData.kpis.totalBookings}
                      </p>
                      <span className="text-[11px] text-[#4A5D52] block mt-1 tabular-nums">
                        {adminData.kpis.totalPassengers} {isBn ? 'নিবন্ধিত যাত্রী' : 'passengers'}
                      </span>
                    </div>

                    <div className="bg-white rounded-xl p-4 sm:p-5 border border-[#0B3B24]/12">
                      <span className="text-[11px] font-semibold text-[#6A7D72]">
                        {isBn ? 'আসন দখল হার' : 'Seat Occupancy'}
                      </span>
                      <p className="font-serif text-2xl sm:text-3xl font-bold text-[#062A18] mt-1 tabular-nums">
                        {adminData.kpis.occupancyRate}%
                      </p>
                      <span className="text-[11px] text-[#4A5D52] block mt-1">
                        {isBn ? 'সক্রিয় ফ্লিট সক্ষমতা' : 'Active fleet load'}
                      </span>
                    </div>

                    <div className="bg-white rounded-xl p-4 sm:p-5 border border-[#0B3B24]/12">
                      <span className="text-[11px] font-semibold text-[#6A7D72]">
                        {isBn ? 'সক্রিয় ট্রেন ও স্টেশন' : 'Active Fleet'}
                      </span>
                      <p className="font-serif text-2xl sm:text-3xl font-bold text-[#062A18] mt-1 tabular-nums">
                        {adminData.kpis.activeTrains} / {adminData.kpis.totalTrains}
                      </p>
                      <span className="text-[11px] text-[#4A5D52] block mt-1 tabular-nums">
                        {adminData.kpis.totalStations} {isBn ? 'স্টেশন' : 'stations'} · {adminData.kpis.totalStaff} {isBn ? 'স্টাফ' : 'staff'}
                      </span>
                    </div>

                    <div className="bg-white rounded-xl p-4 sm:p-5 border border-[#0B3B24]/12 col-span-2 md:col-span-1">
                      <span className="text-[11px] font-semibold text-[#6A7D72]">
                        {isBn ? 'রিফান্ড ও সতর্কতা' : 'Pending Refunds · Alerts'}
                      </span>
                      <p className="font-serif text-2xl sm:text-3xl font-bold text-[#C8462E] mt-1 tabular-nums">
                        {adminData.kpis.pendingRefunds} · {adminData.kpis.activeAlerts}
                      </p>
                      <span className="text-[11px] text-[#4A5D52] block mt-1">
                        {isBn ? 'তাৎক্ষণিক পর্যালোচনা' : 'Requires attention'}
                      </span>
                    </div>
                  </div>

                  {/* Analytical Breakdowns */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Payment Gateways */}
                    <div className="lg:col-span-5 bg-white rounded-xl p-5 border border-[#0B3B24]/12 space-y-4">
                      <h2 className="font-serif text-lg font-bold text-[#062A18] flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-[#C8462E]" />
                        <span>{isBn ? 'পেমেন্ট গেটওয়ে আয়' : 'Revenue by Payment Gateway'}</span>
                      </h2>
                      <div className="space-y-3">
                        {Object.entries(adminData.paymentBreakdown).map(([gw, stats]) => {
                          const pct =
                            adminData.kpis.totalRevenue > 0
                              ? Math.round((stats.revenue / adminData.kpis.totalRevenue) * 100)
                              : 0;
                          return (
                            <div key={gw} className="space-y-1 text-xs">
                              <div className="flex justify-between font-semibold text-[#062A18]">
                                <span className="uppercase">{gw}</span>
                                <span className="tabular-nums">
                                  {stats.count} txns · ৳{stats.revenue.toLocaleString()} ({pct}%)
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-[#EFECE0] overflow-hidden">
                                <div
                                  className="h-full bg-[#062A18] rounded-full"
                                  style={{ width: `${stats.revenue > 0 ? Math.max(4, pct) : 0}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Seat Class Demand */}
                    <div className="lg:col-span-4 bg-white rounded-xl p-5 border border-[#0B3B24]/12 space-y-4">
                      <h2 className="font-serif text-lg font-bold text-[#062A18] flex items-center gap-2">
                        <Layers className="w-4 h-4 text-[#C8462E]" />
                        <span>{isBn ? 'শ্রেণি অনুযায়ী টিকিট চাহিদা' : 'Bookings by Seat Class'}</span>
                      </h2>
                      <div className="divide-y divide-[#0B3B24]/10 text-xs">
                        {Object.entries(adminData.classBreakdown).map(([cls, stats]) => (
                          <div key={cls} className="py-2 flex items-center justify-between tabular-nums">
                            <span className="font-mono font-bold text-[#062A18]">{cls}</span>
                            <span className="text-[#4A5D52]">
                              {stats.seats} seats · {stats.count} txns
                            </span>
                            <span className="font-bold text-[#062A18]">
                              ৳{stats.revenue.toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Top Corridors + Recent Audit */}
                    <div className="lg:col-span-3 bg-white rounded-xl p-5 border border-[#0B3B24]/12 space-y-4">
                      <h2 className="font-serif text-lg font-bold text-[#062A18] flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#C8462E]" />
                        <span>{isBn ? 'শীর্ষ রুট' : 'Top Corridors'}</span>
                      </h2>
                      {adminData.routeBreakdown.length === 0 ? (
                        <p className="text-xs text-[#6A7D72]">No confirmed route data yet.</p>
                      ) : (
                        <div className="space-y-2.5 text-xs">
                          {adminData.routeBreakdown.map((r) => (
                            <div
                              key={r.route}
                              className="p-2.5 rounded-lg bg-[#FAF9F4] border border-[#0B3B24]/10"
                            >
                              <span className="font-semibold text-[#062A18] block truncate">
                                {r.route}
                              </span>
                              <span className="text-[11px] text-[#4A5D52] tabular-nums">
                                {r.count} bookings · ৳{r.revenue.toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Quick Recent Activity */}
                  <div className="bg-white rounded-xl p-5 border border-[#0B3B24]/12 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-serif text-lg font-bold text-[#062A18] flex items-center gap-2">
                        <Shield className="w-4 h-4 text-[#C8462E]" />
                        <span>{isBn ? 'সাম্প্রতিক সিস্টেম কার্যক্রম' : 'Recent Audit Activity'}</span>
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('audit')}
                        className="text-xs font-bold text-[#C8462E] hover:underline cursor-pointer"
                      >
                        {isBn ? 'সব দেখুন →' : 'View Full Log →'}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                      {adminData.auditLogs.slice(0, 6).map((log) => (
                        <div
                          key={log.id}
                          className="p-3 rounded-lg bg-[#FAF9F4] border border-[#0B3B24]/10"
                        >
                          <div className="flex items-center justify-between gap-2 font-bold text-[#062A18]">
                            <span className="truncate">{log.action}</span>
                            <span className="text-[10px] text-[#6A7D72] uppercase">
                              {log.actorRole}
                            </span>
                          </div>
                          <span className="block text-[#4A5D52] truncate mt-0.5">
                            {log.actorName} · {log.target}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== TAB 2: TRAINS, ROUTES & STATIONS ==================== */}
              {activeTab === 'trains' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="font-serif text-2xl font-bold text-[#062A18]">
                        {isBn ? 'ট্রেন, রুট, স্টপেজ ও ভাড়া ব্যবস্থাপনা' : 'Train, Route, Stoppage & Fare Management'}
                      </h1>
                      <p className="text-xs text-[#4A5D52]">
                        {isBn
                          ? 'ট্রেন তৈরি/সম্পাদনা/মুছুন, সক্রিয়-নিষ্ক্রিয় টগল করুন ও স্টেশন পরিচালনা করুন'
                          : 'Create, edit stoppages and fares, activate/deactivate, or delete trains and stations'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTrain(null);
                        setTrainEditorOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#062A18] hover:bg-[#0B5A34] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{isBn ? 'নতুন ট্রেন যুক্ত করুন' : 'Add Express Train'}</span>
                    </button>
                  </div>

                  {/* Filter Bar */}
                  <div className="bg-white rounded-xl p-4 border border-[#0B3B24]/12 flex flex-wrap items-center justify-between gap-3">
                    <div className="relative flex-1 min-w-[220px]">
                      <Search className="w-4 h-4 text-[#4A5D52] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={trainSearch}
                        onChange={(e) => setTrainSearch(e.target.value)}
                        placeholder={isBn ? 'ট্রেন নম্বর, নাম বা রুট খুঁজুন...' : 'Search by number, train name, or station...'}
                        className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#0B3B24]/20 text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F5F3EC] border border-[#0B3B24]/10 text-xs">
                      {(['all', 'active', 'inactive'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setTrainActiveFilter(f)}
                          className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer capitalize ${
                            trainActiveFilter === f
                              ? 'bg-white text-[#062A18] shadow-xs'
                              : 'text-[#4A5D52]'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Trains Table */}
                  <div className="bg-white rounded-xl border border-[#0B3B24]/12 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-[#FAF9F4] border-b border-[#0B3B24]/12 text-[11px] text-[#6A7D72]">
                          <tr>
                            <th className="py-3 px-4 font-bold">{isBn ? 'ট্রেন' : 'Train'}</th>
                            <th className="py-3 px-4 font-bold">{isBn ? 'রুট ও সময়' : 'Route & Schedule'}</th>
                            <th className="py-3 px-4 font-bold">{isBn ? 'স্টপেজ ও শ্রেণি' : 'Stops & Classes'}</th>
                            <th className="py-3 px-4 font-bold">{isBn ? 'অবস্থা' : 'Visibility'}</th>
                            <th className="py-3 px-4 font-bold text-right">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#0B3B24]/10">
                          {filteredTrains.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-10 text-center text-[#6A7D72]">
                                {isBn ? 'কোনো ট্রেন পাওয়া যায়নি।' : 'No trains match your current filters.'}
                              </td>
                            </tr>
                          ) : (
                            filteredTrains.map((tr) => {
                              const isAct = tr.isActive !== false;
                              return (
                                <tr key={tr.id} className="hover:bg-[#FAF9F4]/70">
                                  <td className="py-3 px-4">
                                    <div className="font-bold text-[#062A18]">
                                      <span className="font-mono">#{tr.number}</span> {isBn ? tr.nameBn : tr.name}
                                    </div>
                                    <span className="text-[11px] text-[#4A5D52]">
                                      {tr.category} · {tr.platform || 'Platform 1'}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4">
                                    <div className="font-semibold text-[#062A18]">
                                      {localizeStation(tr.from, language)} → {localizeStation(tr.to, language)}
                                    </div>
                                    <span className="text-[11px] text-[#4A5D52] tabular-nums">
                                      {tr.departureTime} – {tr.arrivalTime} ({tr.duration})
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 tabular-nums">
                                    <div className="text-[#062A18] font-medium">
                                      {tr.stops.length} stops · {tr.distanceKm} km
                                    </div>
                                    <span className="text-[11px] text-[#4A5D52]">
                                      {tr.classes.map((c) => `${c.code}: ৳${c.fare}`).slice(0, 3).join(' · ')}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4">
                                    <span
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold text-[10.5px] ${
                                        isAct
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : 'bg-slate-200 text-slate-700'
                                      }`}
                                    >
                                      {isAct ? 'ACTIVE' : 'INACTIVE'}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4">
                                    <div className="flex items-center justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingTrain(tr);
                                          setTrainEditorOpen(true);
                                        }}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#0B3B24]/20 bg-white hover:bg-[#F5F3EC] font-semibold text-[#062A18] cursor-pointer"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                        <span>{isBn ? 'সম্পাদনা' : 'Edit'}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => requestToggleTrainActive(tr)}
                                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer border ${
                                          isAct
                                            ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                                            : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                        }`}
                                      >
                                        <Power className="w-3.5 h-3.5" />
                                        <span>{isAct ? (isBn ? 'বন্ধ' : 'Disable') : isBn ? 'চালু' : 'Enable'}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => requestDeleteTrain(tr)}
                                        aria-label={`Delete train ${tr.name}`}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[#9B2C2C] font-semibold cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>{isBn ? 'মুছুন' : 'Delete'}</span>
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Stations Directory */}
                  <div className="bg-white rounded-xl p-5 border border-[#0B3B24]/12 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-serif text-lg font-bold text-[#062A18]">
                          {isBn ? `রেলওয়ে স্টেশন ডিরেক্টরি (${adminData.stations.length})` : `Railway Station Directory (${adminData.stations.length})`}
                        </h2>
                        <p className="text-xs text-[#4A5D52]">
                          {isBn ? 'নতুন স্টেশন যুক্ত করুন অথবা তালিকা থেকে মুছে ফেলুন' : 'Add new stations or remove deprecated stations from search'}
                        </p>
                      </div>
                      <form onSubmit={handleAddStation} className="flex gap-2">
                        <input
                          type="text"
                          required
                          value={newStationName}
                          onChange={(e) => setNewStationName(e.target.value)}
                          placeholder={isBn ? 'স্টেশনের নাম...' : 'New station name...'}
                          className="px-3 py-2 rounded-lg border border-[#0B3B24]/20 text-xs min-w-[200px]"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#062A18] text-white text-xs font-bold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{isBn ? 'যুক্ত' : 'Add'}</span>
                        </button>
                      </form>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                      {adminData.stations.map((st) => (
                        <div
                          key={st}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FAF9F4] border border-[#0B3B24]/12 text-xs"
                        >
                          <span className="font-medium text-[#062A18] truncate">{st}</span>
                          <button
                            type="button"
                            onClick={() => requestDeleteStation(st)}
                            aria-label={`Remove station ${st}`}
                            className="text-[#9B2C2C] hover:bg-red-100 p-1 rounded cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== TAB 3: BOOKINGS, REFUNDS & LEDGER ==================== */}
              {activeTab === 'bookings' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="font-serif text-2xl font-bold text-[#062A18]">
                        {isBn ? 'বুকিং, পেমেন্ট ও রিফান্ড তদারকি' : 'Bookings, Payments & Refund Oversight'}
                      </h1>
                      <p className="text-xs text-[#4A5D52]">
                        {isBn
                          ? 'টিকিট অনুসন্ধান, বিস্তারিত পর্যবেক্ষণ, এক-ক্লিক রিফান্ড, বুকিং মুছে ফেলা ও CSV এক্সপোর্ট'
                          : 'Search passenger tickets, inspect seat rosters, process refunds, delete records, and export CSV'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={exportBookingsCsv}
                      disabled={filteredBookings.length === 0}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#062A18] hover:bg-[#0B5A34] disabled:opacity-50 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-4 h-4" />
                      <span>{isBn ? 'CSV ডাউনলোড' : 'Export Filtered CSV'}</span>
                    </button>
                  </div>

                  {/* Filter Bar */}
                  <div className="bg-white rounded-xl p-4 border border-[#0B3B24]/12 flex flex-wrap items-center justify-between gap-3">
                    <div className="relative flex-1 min-w-[240px]">
                      <Search className="w-4 h-4 text-[#4A5D52] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={bookingSearch}
                        onChange={(e) => setBookingSearch(e.target.value)}
                        placeholder={
                          isBn
                            ? 'PNR, যাত্রীর নাম, মোবাইল, ইমেইল বা ট্রেন...'
                            : 'Search PNR, passenger name, phone, email, or train...'
                        }
                        className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#0B3B24]/20 text-xs"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F5F3EC] border border-[#0B3B24]/10 text-xs">
                      {['ALL', 'CONFIRMED', 'PENDING_PAYMENT', 'CANCELLED', 'REFUND_COMPLETED'].map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setBookingStatusFilter(st)}
                            className={`px-2.5 py-1.5 rounded-md font-semibold cursor-pointer ${
                              bookingStatusFilter === st
                                ? 'bg-white text-[#062A18] shadow-xs'
                                : 'text-[#4A5D52]'
                            }`}
                          >
                            {st.replace('_', ' ')}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Bookings Table */}
                  <div className="bg-white rounded-xl border border-[#0B3B24]/12 overflow-hidden">
                    <div className="overflow-x-auto max-h-[440px]">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 bg-[#FAF9F4] border-b border-[#0B3B24]/12 text-[11px] text-[#6A7D72]">
                          <tr>
                            <th className="py-3 px-4 font-bold">PNR</th>
                            <th className="py-3 px-4 font-bold">{isBn ? 'যাত্রী' : 'Passenger'}</th>
                            <th className="py-3 px-4 font-bold">{isBn ? 'ট্রেন ও তারিখ' : 'Train & Date'}</th>
                            <th className="py-3 px-4 font-bold">{isBn ? 'আসন' : 'Seats'}</th>
                            <th className="py-3 px-4 font-bold text-right">{isBn ? 'ভাড়া' : 'Fare'}</th>
                            <th className="py-3 px-4 font-bold">{isBn ? 'অবস্থা' : 'Status'}</th>
                            <th className="py-3 px-4 font-bold text-right">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#0B3B24]/10">
                          {filteredBookings.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-10 text-center text-[#6A7D72]">
                                {isBn ? 'কোনো বুকিং পাওয়া যায়নি।' : 'No bookings match your search.'}
                              </td>
                            </tr>
                          ) : (
                            filteredBookings.map((b) => (
                              <tr
                                key={b.pnr}
                                className="hover:bg-[#FAF9F4]/80 cursor-pointer"
                                onClick={() => setSelectedBooking(b)}
                              >
                                <td className="py-3 px-4 font-mono font-bold text-[#062A18]">
                                  {b.pnr}
                                </td>
                                <td className="py-3 px-4">
                                  <span className="font-semibold text-[#062A18] block">
                                    {b.passengerName}
                                  </span>
                                  <span className="text-[11px] text-[#4A5D52] font-mono">
                                    {b.passengerPhone}
                                  </span>
                                </td>
                                <td className="py-3 px-4">
                                  <span className="font-semibold text-[#062A18] block">
                                    #{b.train.number} {isBn ? b.train.nameBn : b.train.name}
                                  </span>
                                  <span className="text-[11px] text-[#4A5D52] tabular-nums">
                                    {localizeStation(b.fromStation || b.train.from, language)} →{' '}
                                    {localizeStation(b.toStation || b.train.to, language)} ·{' '}
                                    {b.date} · {b.paymentMethod.toUpperCase()}
                                  </span>
                                </td>
                                <td className="py-3 px-4 font-mono text-[#062A18]">
                                  {b.seatClass} · {b.coach} ({b.seats.join(', ')})
                                </td>
                                <td className="py-3 px-4 text-right font-bold tabular-nums text-[#062A18]">
                                  ৳{b.totalFare.toLocaleString()}
                                </td>
                                <td className="py-3 px-4">
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded text-[10.5px] font-bold ${
                                      b.bookingStatus === 'CONFIRMED' || b.bookingStatus === 'COMPLETED'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : b.bookingStatus === 'PENDING_PAYMENT'
                                        ? 'bg-amber-100 text-amber-900'
                                        : 'bg-red-100 text-[#9B2C2C]'
                                    }`}
                                  >
                                    {b.bookingStatus}
                                  </span>
                                </td>
                                <td
                                  className="py-3 px-4"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedBooking(b)}
                                      className="px-2.5 py-1 rounded-lg border border-[#0B3B24]/20 bg-white hover:bg-[#F5F3EC] font-semibold text-[#062A18] cursor-pointer"
                                    >
                                      {isBn ? 'বিস্তারিত' : 'Inspect'}
                                    </button>
                                    {b.status !== 'cancelled' && b.status !== 'completed' && (
                                      <button
                                        type="button"
                                        onClick={() => requestRefundBooking(b)}
                                        title="Cancel & Refund"
                                        className="p-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 cursor-pointer"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => requestDeleteBooking(b)}
                                      title="Delete Booking"
                                      className="p-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[#9B2C2C] cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Staff-Submitted Refund Requests Queue */}
                  <div className="bg-white rounded-xl p-5 border border-[#0B3B24]/12 space-y-4">
                    <h2 className="font-serif text-lg font-bold text-[#062A18]">
                      {isBn
                        ? `স্টাফ রিফান্ড ও বাতিল অনুরোধ (${adminData.refundRequests.length})`
                        : `Cancellation & Refund Request Queue (${adminData.refundRequests.length})`}
                    </h2>
                    {adminData.refundRequests.length === 0 ? (
                      <p className="text-xs text-[#6A7D72]">
                        {isBn
                          ? 'স্টাফ কাউন্টার থেকে কোনো পেন্ডিং রিফান্ড অনুরোধ আসেনি।'
                          : 'No refund requests submitted from staff counters yet.'}
                      </p>
                    ) : (
                      <div className="divide-y divide-[#0B3B24]/10 text-xs">
                        {adminData.refundRequests.map((reqItem) => (
                          <div
                            key={reqItem.id}
                            className="py-3 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-bold text-[#062A18]">
                                  {reqItem.pnr}
                                </span>
                                <span className="font-semibold text-[#062A18]">
                                  {reqItem.passengerName}
                                </span>
                                <span className="font-bold tabular-nums text-[#062A18]">
                                  · ৳{reqItem.amount.toLocaleString()}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    reqItem.status === 'refunded' || reqItem.status === 'approved'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : reqItem.status === 'rejected'
                                      ? 'bg-red-100 text-[#9B2C2C]'
                                      : 'bg-amber-100 text-amber-900'
                                  }`}
                                >
                                  {reqItem.status}
                                </span>
                              </div>
                              <p className="text-[#4A5D52]">
                                {reqItem.reason} · Requested by {reqItem.requestedBy}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {reqItem.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => requestResolveRefundReq(reqItem, 'refunded')}
                                    className="px-3 py-1.5 rounded-lg bg-[#062A18] hover:bg-[#0B5A34] text-white font-bold cursor-pointer"
                                  >
                                    {isBn ? 'অনুমোদন ও রিফান্ড' : 'Approve & Refund'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => requestResolveRefundReq(reqItem, 'rejected')}
                                    className="px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 font-bold cursor-pointer"
                                  >
                                    {isBn ? 'প্রত্যাখ্যান' : 'Reject'}
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => requestDeleteRefundReq(reqItem)}
                                aria-label="Delete refund request"
                                className="p-1.5 rounded-lg border border-red-200 bg-red-50 text-[#9B2C2C] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Read-Only Transactions Ledger */}
                  <div className="bg-white rounded-xl p-5 border border-[#0B3B24]/12 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-serif text-lg font-bold text-[#062A18] flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-[#C8462E]" />
                        <span>
                          {isBn
                            ? `লেনদেনের খতিয়ান (${adminData.transactions.length})`
                            : `Payment Transactions Ledger (${adminData.transactions.length})`}
                        </span>
                      </h2>
                      <span className="text-[11px] font-semibold text-[#4A5D52]">
                        {isBn ? 'অডিট-সুরক্ষিত (শুধুমাত্র পাঠযোগ্য)' : 'Read-Only Settlement Ledger'}
                      </span>
                    </div>
                    <div className="overflow-x-auto max-h-72">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 bg-[#FAF9F4] border-b border-[#0B3B24]/15 text-[11px] text-[#6A7D72]">
                          <tr>
                            <th className="py-2.5 px-3">PNR</th>
                            <th className="py-2.5 px-3">Transaction ID</th>
                            <th className="py-2.5 px-3">Gateway</th>
                            <th className="py-2.5 px-3 text-right">Amount</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3">Timestamp</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#0B3B24]/10">
                          {adminData.transactions.map((tx) => (
                            <tr key={tx.id || tx.transactionId} className="hover:bg-[#FAF9F4]">
                              <td className="py-2.5 px-3 font-mono font-bold">{tx.pnr}</td>
                              <td className="py-2.5 px-3 font-mono text-[#4A5D52]">
                                {tx.transactionId}
                              </td>
                              <td className="py-2.5 px-3 uppercase font-semibold">
                                {tx.paymentMethod}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold tabular-nums">
                                {tx.currency} {tx.amount.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    tx.status === 'SUCCESS'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : tx.status === 'FAILED'
                                      ? 'bg-red-100 text-[#9B2C2C]'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {tx.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-[#6A7D72] tabular-nums">
                                {new Date(tx.createdAt).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== TAB 4: LIVE OPERATIONS & SERVICE ALERTS ==================== */}
              {activeTab === 'operations' && (
                <div className="space-y-6">
                  <div>
                    <h1 className="font-serif text-2xl font-bold text-[#062A18]">
                      {isBn ? 'লাইভ ট্রেন অপারেশন ও সার্ভিস অ্যালার্ট' : 'Live Train Operations & Service Alerts'}
                    </h1>
                    <p className="text-xs text-[#4A5D52]">
                      {isBn
                        ? 'ট্রেনের চলমান অবস্থা, বিলম্ব মিনিট, প্ল্যাটফর্ম ও যাত্রীদের জন্য সতর্কবার্তা পরিচালনা করুন'
                        : 'Update journey status, delay minutes, platform assignments, and publish disruption notices'}
                    </p>
                  </div>

                  {/* Service Alerts CRUD */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <form
                      onSubmit={handleSaveAlert}
                      className="lg:col-span-5 bg-white rounded-xl p-5 border border-[#0B3B24]/12 space-y-3"
                    >
                      <h2 className="font-serif text-lg font-bold text-[#062A18] flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-[#C8462E]" />
                        <span>
                          {alertDraft.id
                            ? isBn
                              ? 'সতর্কবার্তা সম্পাদনা'
                              : 'Edit Service Alert'
                            : isBn
                            ? 'নতুন সার্ভিস অ্যালার্ট প্রকাশ'
                            : 'Publish Service Alert'}
                        </span>
                      </h2>

                      <input
                        type="text"
                        required
                        value={alertDraft.title}
                        onChange={(e) => setAlertDraft({ ...alertDraft, title: e.target.value })}
                        placeholder={isBn ? 'শিরোনাম (যেমন: সিগন্যাল মেরামত)' : 'Alert title (e.g. Track Speed Caution)'}
                        className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20 text-xs"
                      />

                      <textarea
                        rows={3}
                        required
                        value={alertDraft.message}
                        onChange={(e) => setAlertDraft({ ...alertDraft, message: e.target.value })}
                        placeholder={isBn ? 'বিস্তারিত বার্তা লিখুন...' : 'Detailed operational notice for staff and passengers...'}
                        className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20 text-xs"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                        <select
                          value={alertDraft.severity}
                          onChange={(e) =>
                            setAlertDraft({
                              ...alertDraft,
                              severity: e.target.value as ServiceAlertSeverity,
                            })
                          }
                          aria-label="Alert severity"
                          className="px-3 py-2 rounded-lg border border-[#0B3B24]/20 bg-white"
                        >
                          <option value="info">Info</option>
                          <option value="warning">Warning</option>
                          <option value="critical">Critical</option>
                        </select>
                        <select
                          value={alertDraft.trainSlug}
                          onChange={(e) =>
                            setAlertDraft({ ...alertDraft, trainSlug: e.target.value })
                          }
                          aria-label="Related train"
                          className="px-3 py-2 rounded-lg border border-[#0B3B24]/20 bg-white"
                        >
                          <option value="">All Trains</option>
                          {adminData.trains.map((t) => (
                            <option key={t.id} value={t.id}>
                              #{t.number} {t.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={alertDraft.station}
                          onChange={(e) =>
                            setAlertDraft({ ...alertDraft, station: e.target.value })
                          }
                          aria-label="Related station"
                          className="px-3 py-2 rounded-lg border border-[#0B3B24]/20 bg-white"
                        >
                          <option value="">All Stations</option>
                          {adminData.stations.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="submit"
                          disabled={alertSaving}
                          className="px-4 py-2 rounded-lg bg-[#062A18] hover:bg-[#0B5A34] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                        >
                          {alertDraft.id
                            ? isBn
                              ? 'হালনাগাদ করুন'
                              : 'Update Alert'
                            : isBn
                            ? 'প্রকাশ করুন'
                            : 'Publish Notice'}
                        </button>
                        {alertDraft.id && (
                          <button
                            type="button"
                            onClick={() =>
                              setAlertDraft({
                                title: '',
                                message: '',
                                severity: 'warning',
                                trainSlug: '',
                                station: '',
                              })
                            }
                            className="px-3 py-2 rounded-lg border border-[#0B3B24]/20 text-xs font-semibold cursor-pointer"
                          >
                            Cancel Edit
                          </button>
                        )}
                      </div>
                    </form>

                    {/* Active & Resolved Alerts List */}
                    <div className="lg:col-span-7 bg-white rounded-xl p-5 border border-[#0B3B24]/12 space-y-3">
                      <h2 className="font-serif text-lg font-bold text-[#062A18]">
                        {isBn
                          ? `চলমান ও পূর্ববর্তী অ্যালার্ট (${adminData.serviceAlerts.length})`
                          : `Published Service Notices (${adminData.serviceAlerts.length})`}
                      </h2>
                      {adminData.serviceAlerts.length === 0 ? (
                        <p className="text-xs text-[#6A7D72]">No service alerts published.</p>
                      ) : (
                        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 text-xs">
                          {adminData.serviceAlerts.map((alert) => (
                            <div
                              key={alert.id}
                              className="p-3.5 rounded-xl bg-[#FAF9F4] border border-[#0B3B24]/12 flex flex-wrap items-start justify-between gap-3"
                            >
                              <div className="space-y-1 flex-1 min-w-[200px]">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                      alert.severity === 'critical'
                                        ? 'bg-red-100 text-[#9B2C2C]'
                                        : alert.severity === 'warning'
                                        ? 'bg-amber-100 text-amber-900'
                                        : 'bg-sky-100 text-sky-900'
                                    }`}
                                  >
                                    {alert.severity}
                                  </span>
                                  <span className="font-bold text-[#062A18]">{alert.title}</span>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                      alert.status === 'active'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-slate-200 text-slate-700'
                                    }`}
                                  >
                                    {alert.status}
                                  </span>
                                </div>
                                <p className="text-[#4A5D52]">{alert.message}</p>
                                <span className="text-[11px] text-[#6A7D72] block">
                                  {alert.trainNumber ? `#${alert.trainNumber} · ` : ''}
                                  {alert.station ? `${alert.station} · ` : ''}
                                  {new Date(alert.createdAt).toLocaleString()}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAlertDraft({
                                      id: alert.id,
                                      title: alert.title,
                                      message: alert.message,
                                      severity: alert.severity,
                                      trainSlug: alert.trainSlug || '',
                                      station: alert.station || '',
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-lg border border-[#0B3B24]/20 bg-white font-semibold cursor-pointer"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleAlertStatus(alert)}
                                  className="px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 font-semibold cursor-pointer"
                                >
                                  {alert.status === 'active' ? 'Resolve' : 'Reopen'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => requestDeleteAlert(alert)}
                                  aria-label="Delete alert"
                                  className="p-1.5 rounded-lg border border-red-200 bg-red-50 text-[#9B2C2C] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Live Fleet Delay & Platform Control Table */}
                  <div className="bg-white rounded-xl border border-[#0B3B24]/12 overflow-hidden">
                    <div className="px-5 py-4 border-b border-[#0B3B24]/10 flex items-center justify-between">
                      <h2 className="font-serif text-lg font-bold text-[#062A18] flex items-center gap-2">
                        <Activity className="w-4 h-4 text-[#C8462E]" />
                        <span>{isBn ? 'লাইভ ফ্লিট স্ট্যাটাস, বিলম্ব ও প্ল্যাটফর্ম' : 'Live Fleet Status, Delays & Platforms'}</span>
                      </h2>
                    </div>
                    <div className="overflow-x-auto max-h-[480px]">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 bg-[#FAF9F4] border-b border-[#0B3B24]/12 text-[11px] text-[#6A7D72]">
                          <tr>
                            <th className="py-3 px-4 font-bold">Train</th>
                            <th className="py-3 px-4 font-bold">Route & Departs</th>
                            <th className="py-3 px-4 font-bold">Status</th>
                            <th className="py-3 px-4 font-bold">Delay (Min)</th>
                            <th className="py-3 px-4 font-bold">Platform</th>
                            <th className="py-3 px-4 font-bold text-right">Save</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#0B3B24]/10">
                          {adminData.trains.map((tr) => {
                            const draft = opsDrafts[tr.id] || {
                              status: tr.status || 'On Time',
                              delayMinutes: tr.delayMinutes ?? 0,
                              platform: tr.platform || 'Platform 1',
                            };
                            return (
                              <tr key={tr.id} className="hover:bg-[#FAF9F4]/60">
                                <td className="py-2.5 px-4 font-bold text-[#062A18]">
                                  <span className="font-mono">#{tr.number}</span> {isBn ? tr.nameBn : tr.name}
                                </td>
                                <td className="py-2.5 px-4 text-[#4A5D52]">
                                  {localizeStation(tr.from, language)} → {localizeStation(tr.to, language)} ·{' '}
                                  <span className="tabular-nums">{tr.departureTime}</span>
                                </td>
                                <td className="py-2.5 px-4">
                                  <select
                                    value={draft.status}
                                    onChange={(e) =>
                                      setOpsDrafts((prev) => ({
                                        ...prev,
                                        [tr.id]: { ...draft, status: e.target.value as JourneyStatus },
                                      }))
                                    }
                                    aria-label={`Status for ${tr.name}`}
                                    className="px-2.5 py-1.5 rounded-lg border border-[#0B3B24]/20 bg-white font-semibold"
                                  >
                                    {(['On Time', 'Boarding', 'Departed', 'Delayed', 'Arrived'] as JourneyStatus[]).map(
                                      (st) => (
                                        <option key={st} value={st}>
                                          {st}
                                        </option>
                                      )
                                    )}
                                  </select>
                                </td>
                                <td className="py-2.5 px-4">
                                  <input
                                    type="number"
                                    min={0}
                                    max={720}
                                    value={draft.delayMinutes}
                                    onChange={(e) =>
                                      setOpsDrafts((prev) => ({
                                        ...prev,
                                        [tr.id]: { ...draft, delayMinutes: Number(e.target.value) },
                                      }))
                                    }
                                    aria-label={`Delay minutes for ${tr.name}`}
                                    className="w-20 px-2.5 py-1.5 rounded-lg border border-[#0B3B24]/20 tabular-nums"
                                  />
                                </td>
                                <td className="py-2.5 px-4">
                                  <input
                                    type="text"
                                    value={draft.platform}
                                    onChange={(e) =>
                                      setOpsDrafts((prev) => ({
                                        ...prev,
                                        [tr.id]: { ...draft, platform: e.target.value },
                                      }))
                                    }
                                    aria-label={`Platform for ${tr.name}`}
                                    className="w-28 px-2.5 py-1.5 rounded-lg border border-[#0B3B24]/20"
                                  />
                                </td>
                                <td className="py-2.5 px-4 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveTrainOps(tr.id)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#062A18] hover:bg-[#0B5A34] text-white font-bold cursor-pointer"
                                  >
                                    <Save className="w-3.5 h-3.5" />
                                    <span>Save</span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== TAB 5: STAFF & ACCESS MANAGEMENT ==================== */}
              {activeTab === 'users' && (
                <div className="space-y-6">
                  <div>
                    <h1 className="font-serif text-2xl font-bold text-[#062A18]">
                      {isBn ? 'স্টাফ, যাত্রী ও অ্যাক্সেস নিয়ন্ত্রণ' : 'Staff, Passenger & Access Control'}
                    </h1>
                    <p className="text-xs text-[#4A5D52]">
                      {isBn
                        ? 'স্টাফদের স্টেশন ও ট্রেন বরাদ্দ, অ্যাকাউন্ট ব্লক/আনব্লক বা অ্যাকাউন্ট মুছে ফেলুন'
                        : 'Edit staff station assignments, assign trains to operators, block/unblock, or delete accounts'}
                    </p>
                  </div>

                  {/* Directory Filter */}
                  <div className="bg-white rounded-xl p-4 border border-[#0B3B24]/12 flex flex-wrap items-center justify-between gap-3">
                    <div className="relative flex-1 min-w-[220px]">
                      <Search className="w-4 h-4 text-[#4A5D52] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder={isBn ? 'নাম, ইমেইল, মোবাইল বা এমপ্লয়ি আইডি...' : 'Search by name, email, phone, employee ID, or station...'}
                        className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#0B3B24]/20 text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F5F3EC] border border-[#0B3B24]/10 text-xs">
                      {(['all', 'staff', 'passenger', 'admin'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setUserRoleFilter(r)}
                          className={`px-3 py-1.5 rounded-md font-semibold capitalize cursor-pointer ${
                            userRoleFilter === r ? 'bg-white text-[#062A18] shadow-xs' : 'text-[#4A5D52]'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Accounts List */}
                  <div className="bg-white rounded-xl border border-[#0B3B24]/12 divide-y divide-[#0B3B24]/10 text-xs">
                    {filteredUsers.map((u) => {
                      const isSelf = u.id === currentUser.id;
                      const blocked = Boolean(u.isBlocked);
                      const draft = (u.id && staffEditDrafts[u.id]) || {
                        assignedStation: u.assignedStation || '',
                        employeeId: u.employeeId || '',
                      };
                      return (
                        <div
                          key={u.id || u.email}
                          className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[#FAF9F4]/60"
                        >
                          <div className="space-y-1 min-w-[240px]">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm text-[#062A18]">{u.name}</span>
                              <span className="px-2 py-0.5 rounded bg-[#062A18]/10 text-[#062A18] text-[10px] font-bold uppercase">
                                {u.role}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  blocked
                                    ? 'bg-red-100 text-[#9B2C2C]'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {blocked ? 'BLOCKED' : 'ACTIVE'}
                              </span>
                              {isSelf && (
                                <span className="text-[10.5px] font-bold text-[#C8462E]">
                                  (Current Session)
                                </span>
                              )}
                            </div>
                            <span className="block text-[#4A5D52]">
                              {u.email} {u.phone ? `· ${u.phone}` : ''}
                            </span>
                          </div>

                          {/* Inline Staff Station & ID Editor */}
                          {u.role === 'staff' && u.id && (
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                placeholder="Employee ID"
                                value={draft.employeeId}
                                onChange={(e) =>
                                  setStaffEditDrafts((prev) => ({
                                    ...prev,
                                    [u.id!]: { ...draft, employeeId: e.target.value },
                                  }))
                                }
                                className="w-28 px-2.5 py-1.5 rounded-lg border border-[#0B3B24]/20 font-mono"
                              />
                              <select
                                value={draft.assignedStation}
                                onChange={(e) =>
                                  setStaffEditDrafts((prev) => ({
                                    ...prev,
                                    [u.id!]: { ...draft, assignedStation: e.target.value },
                                  }))
                                }
                                aria-label={`Assigned station for ${u.name}`}
                                className="px-2.5 py-1.5 rounded-lg border border-[#0B3B24]/20 bg-white max-w-[180px]"
                              >
                                <option value="">Unassigned Station</option>
                                {adminData.stations.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => handleSaveStaffProfile(u.id!)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#062A18] text-white font-semibold cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          )}

                          {u.id && !isSelf && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => requestToggleBlockUser(u)}
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                                  blocked
                                    ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                                    : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
                                }`}
                              >
                                {blocked ? (
                                  <UserCheck className="w-3.5 h-3.5" />
                                ) : (
                                  <Ban className="w-3.5 h-3.5" />
                                )}
                                <span>{blocked ? 'Unblock' : 'Suspend'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => requestDeleteUser(u)}
                                aria-label={`Delete account ${u.name}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[#9B2C2C] font-bold cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Assign Staff Operators to Trains */}
                  <div className="bg-white rounded-xl p-5 border border-[#0B3B24]/12 space-y-4">
                    <h2 className="font-serif text-lg font-bold text-[#062A18]">
                      {isBn ? 'ট্রেনে স্টাফ অপারেটর বরাদ্দ' : 'Assign Staff Operators to Trains'}
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      {adminData.trains.map((tr) => {
                        const staffUsers = adminData.users.filter((u) => u.role === 'staff' && u.id);
                        return (
                          <div
                            key={tr.id}
                            className="p-3 rounded-xl bg-[#FAF9F4] border border-[#0B3B24]/10 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <span className="font-bold text-[#062A18] block truncate">
                                #{tr.number} {isBn ? tr.nameBn : tr.name}
                              </span>
                              <span className="text-[#4A5D52] block truncate">
                                {localizeStation(tr.from, language)} → {localizeStation(tr.to, language)}
                              </span>
                            </div>
                            <select
                              value={tr.staffId || ''}
                              onChange={(e) => handleAssignStaff(tr.id, e.target.value)}
                              aria-label={`Assign staff for ${tr.name}`}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-[#0B3B24]/20 font-semibold text-[#062A18] cursor-pointer max-w-[200px]"
                            >
                              <option value="">Unassigned</option>
                              {staffUsers.map((st) => (
                                <option key={st.id} value={st.id}>
                                  {st.name} ({st.employeeId || st.email})
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== TAB 6: AUDIT LOGS & SYSTEM RULES ==================== */}
              {activeTab === 'audit' && (
                <div className="space-y-6">
                  <div>
                    <h1 className="font-serif text-2xl font-bold text-[#062A18]">
                      {isBn ? 'সিস্টেম অডিট লগ ও বুকিং নীতিমালা' : 'Audit Logs & System Rules'}
                    </h1>
                    <p className="text-xs text-[#4A5D52]">
                      {isBn
                        ? 'সকল প্রশাসনিক, স্টাফ ও বুকিং কার্যক্রমের কালানুক্রমিক রেকর্ড'
                        : 'Chronological record of admin, staff, and passenger mutations stored in MongoDB'}
                    </p>
                  </div>

                  {settingsDraft && (
                    <form
                      onSubmit={handleSaveSettings}
                      className="bg-white rounded-xl p-5 border border-[#0B3B24]/12 space-y-4"
                    >
                      <h2 className="font-serif text-lg font-bold text-[#062A18] flex items-center gap-2">
                        <Settings className="w-4 h-4 text-[#C8462E]" />
                        <span>{isBn ? 'গ্লোবাল বুকিং নীতিমালা' : 'Global Ticketing Policy'}</span>
                      </h2>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <label>
                          <span className="text-[#4A5D52] block mb-1">
                            {isBn ? 'সর্বোচ্চ টিকিট / বুকিং' : 'Max Tickets / Booking'}
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={8}
                            value={settingsDraft.maxTicketsPerBooking}
                            onChange={(e) =>
                              setSettingsDraft({
                                ...settingsDraft,
                                maxTicketsPerBooking: Number(e.target.value),
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20 tabular-nums"
                          />
                        </label>
                        <label>
                          <span className="text-[#4A5D52] block mb-1">
                            {isBn ? 'অগ্রিম দিন' : 'Advance Window (Days)'}
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={15}
                            value={settingsDraft.advanceBookingDays}
                            onChange={(e) =>
                              setSettingsDraft({
                                ...settingsDraft,
                                advanceBookingDays: Number(e.target.value),
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20 tabular-nums"
                          />
                        </label>
                        <label>
                          <span className="text-[#4A5D52] block mb-1">
                            {isBn ? 'সিট হোল্ড (মিনিট)' : 'Seat Hold (Minutes)'}
                          </span>
                          <input
                            type="number"
                            min={3}
                            max={30}
                            value={settingsDraft.seatHoldMinutes}
                            onChange={(e) =>
                              setSettingsDraft({
                                ...settingsDraft,
                                seatHoldMinutes: Number(e.target.value),
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20 tabular-nums"
                          />
                        </label>
                        <label>
                          <span className="text-[#4A5D52] block mb-1">
                            {isBn ? 'রিফান্ড শতাংশ (%)' : 'Refund Percentage (%)'}
                          </span>
                          <input
                            type="number"
                            min={10}
                            max={100}
                            value={settingsDraft.refundPercentage}
                            onChange={(e) =>
                              setSettingsDraft({
                                ...settingsDraft,
                                refundPercentage: Number(e.target.value),
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20 tabular-nums"
                          />
                        </label>
                      </div>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#062A18] hover:bg-[#0B5A34] text-white text-xs font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isBn ? 'নীতিমালা সংরক্ষণ করুন' : 'Save Policy Settings'}</span>
                      </button>
                    </form>
                  )}

                  {/* Audit Log Table */}
                  <div className="bg-white rounded-xl p-5 border border-[#0B3B24]/12 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="relative flex-1 min-w-[220px]">
                        <Search className="w-4 h-4 text-[#4A5D52] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={auditSearch}
                          onChange={(e) => setAuditSearch(e.target.value)}
                          placeholder="Filter logs by actor, action, or target..."
                          className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#0B3B24]/20 text-xs"
                        />
                      </div>
                      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F5F3EC] border border-[#0B3B24]/10 text-xs">
                        {(['all', 'admin', 'staff', 'passenger'] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setAuditRoleFilter(r)}
                            className={`px-2.5 py-1 rounded-md font-semibold capitalize cursor-pointer ${
                              auditRoleFilter === r ? 'bg-white text-[#062A18] shadow-xs' : 'text-[#4A5D52]'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="overflow-x-auto max-h-[480px]">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 bg-[#FAF9F4] border-b border-[#0B3B24]/12 text-[11px] text-[#6A7D72]">
                          <tr>
                            <th className="py-2.5 px-3">Timestamp</th>
                            <th className="py-2.5 px-3">Actor</th>
                            <th className="py-2.5 px-3">Role</th>
                            <th className="py-2.5 px-3">Action</th>
                            <th className="py-2.5 px-3">Target & Summary</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#0B3B24]/10">
                          {filteredAudits.map((log) => (
                            <tr key={log.id} className="hover:bg-[#FAF9F4]">
                              <td className="py-2.5 px-3 text-[#6A7D72] tabular-nums whitespace-nowrap">
                                {new Date(log.timestamp).toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3 font-semibold text-[#062A18]">
                                {log.actorName}
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="px-2 py-0.5 rounded bg-[#062A18]/10 text-[#062A18] text-[10px] font-bold uppercase">
                                  {log.actorRole}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold text-[#062A18]">
                                {log.action}
                              </td>
                              <td className="py-2.5 px-3 text-[#4A5D52]">
                                <span className="font-medium text-[#062A18]">{log.target}</span>
                                {log.summary ? ` · ${log.summary}` : ''}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Train Create / Edit Modal */}
      <TrainEditorModal
        open={trainEditorOpen}
        language={language}
        stations={adminData?.stations || []}
        initialTrain={editingTrain}
        saving={trainSaving}
        onClose={() => {
          if (!trainSaving) {
            setTrainEditorOpen(false);
            setEditingTrain(null);
          }
        }}
        onSubmit={handleSaveTrain}
      />

      {/* Booking Inspection Slide-Over Drawer */}
      <BookingDetailDrawer
        booking={selectedBooking}
        language={language}
        refundPercentage={adminData?.settings.refundPercentage ?? 85}
        busy={bookingBusy}
        onClose={() => setSelectedBooking(null)}
        onRefund={requestRefundBooking}
        onDelete={requestDeleteBooking}
      />

      {/* Destructive / High-Impact Confirmation Modal */}
      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        cancelLabel={isBn ? 'বাতিল' : 'Cancel'}
        variant={confirmState?.variant || 'danger'}
        loading={confirmBusy}
        onConfirm={executeConfirm}
        onCancel={() => {
          if (!confirmBusy) setConfirmState(null);
        }}
      />
    </div>
  );
}
