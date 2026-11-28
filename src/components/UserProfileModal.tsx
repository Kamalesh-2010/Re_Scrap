import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Mail,
  Phone,
  CreditCard,
  Plus,
  Trash2,
  CheckCircle,
  Bell,
  LogOut,
  Save,
  Check,
} from 'lucide-react';
import { UserProfile, UserAddress } from '../types';
import { PAST_PICKUPS } from '../data/mockData';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile | null;
  onUpdateProfile?: (updated: UserProfile) => void;
  onUpdateUser?: (updated: UserProfile) => void;
  onLogout: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdateProfile,
  onUpdateUser,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'addresses' | 'history'>('profile');
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [defaultUpiId, setDefaultUpiId] = useState(user?.defaultUpiId || '');
  const [notifications, setNotifications] = useState(user?.notificationsEnabled ?? true);
  const [isSavedToast, setIsSavedToast] = useState(false);

  const [showAddAddress, setShowAddAddress] = useState(false);
  const [newLabel, setNewLabel] = useState('Home');
  const [newAddressLine, setNewAddressLine] = useState('');
  const [newLandmark, setNewLandmark] = useState('');
  const [newPincode, setNewPincode] = useState('560102');

  useEffect(() => {
    if (isOpen && user) {
      setName(user.name);
      setPhone(user.phone);
      setDefaultUpiId(user.defaultUpiId || '');
      setNotifications(user.notificationsEnabled);
    }
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const handleUpdate = (updated: UserProfile) => {
    if (onUpdateProfile) onUpdateProfile(updated);
    if (onUpdateUser) onUpdateUser(updated);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    handleUpdate({
      ...user,
      name,
      phone,
      defaultUpiId,
      notificationsEnabled: notifications,
    });
    setIsSavedToast(true);
    setTimeout(() => setIsSavedToast(false), 2000);
  };

  const handleAddAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddressLine.trim()) return;

    const newAddr: UserAddress = {
      id: `addr-${Date.now()}`,
      label: newLabel,
      addressLine: newAddressLine,
      landmark: newLandmark,
      city: 'Bengaluru',
      pincode: newPincode,
      isDefault: user.savedAddresses.length === 0,
    };

    handleUpdate({ ...user, savedAddresses: [...user.savedAddresses, newAddr] });
    setShowAddAddress(false);
    setNewAddressLine('');
    setNewLandmark('');
  };

  const handleDeleteAddress = (id: string) => {
    handleUpdate({ ...user, savedAddresses: user.savedAddresses.filter((a) => a.id !== id) });
  };

  const handleSetDefaultAddress = (id: string) => {
    handleUpdate({
      ...user,
      savedAddresses: user.savedAddresses.map((a) => ({ ...a, isDefault: a.id === id })),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1714]/65 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-[#E2E8E5] dark:border-[#263630] my-8"
      >
        <div className="p-6 bg-[#1B4332] dark:bg-[#0F1714] text-white border-b border-[#143326] dark:border-[#263630] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={user.avatarUrl}
              alt={user.name}
              className="h-12 w-12 rounded-xl object-cover border-2 border-[#FBBF24]"
            />
            <div>
              <h2 className="font-display text-lg font-bold tracking-tight flex items-center gap-2">
                <span>{user.name}</span>
                <span className="text-[11px] font-medium text-[#FBBF24]">Verified Member</span>
              </h2>
              <p className="text-xs text-white/75 font-data">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="min-h-[44px] min-w-[44px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex border-b border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] px-6 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`py-3 px-4 border-b-2 cursor-pointer ${
              activeTab === 'profile'
                ? 'border-[#1B4332] dark:border-[#40916C] text-[#1B4332] dark:text-[#40916C]'
                : 'border-transparent text-[#52635C] dark:text-[#94A39E]'
            }`}
          >
            Profile &amp; Payments
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('addresses')}
            className={`py-3 px-4 border-b-2 cursor-pointer ${
              activeTab === 'addresses'
                ? 'border-[#1B4332] dark:border-[#40916C] text-[#1B4332] dark:text-[#40916C]'
                : 'border-transparent text-[#52635C] dark:text-[#94A39E]'
            }`}
          >
            Addresses ({user.savedAddresses.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`py-3 px-4 border-b-2 cursor-pointer ${
              activeTab === 'history'
                ? 'border-[#1B4332] dark:border-[#40916C] text-[#1B4332] dark:text-[#40916C]'
                : 'border-transparent text-[#52635C] dark:text-[#94A39E]'
            }`}
          >
            History ({PAST_PICKUPS.length})
          </button>
        </div>

        <div className="p-6 max-h-[65vh] overflow-y-auto">
          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {isSavedToast && (
                <div className="p-3 bg-[#EEF4F0] dark:bg-[#20302A] border border-[#1B4332]/25 dark:border-[#40916C]/30 rounded-xl text-[#16A34A] dark:text-[#4ADE80] text-xs font-semibold flex items-center gap-2">
                  <Check className="h-4 w-4" />
                  <span>Profile updated successfully.</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-[#52635C] dark:text-[#94A39E] font-medium mb-1">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-2.5 h-4 w-4 text-[#52635C] dark:text-[#94A39E]" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#52635C] dark:text-[#94A39E] font-medium mb-1">
                    Mobile Phone
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 h-4 w-4 text-[#52635C] dark:text-[#94A39E]" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] font-data focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#52635C] dark:text-[#94A39E] font-medium mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-[#52635C] dark:text-[#94A39E]" />
                    <input
                      type="email"
                      value={user.email}
                      disabled
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#EEF4F0]/50 dark:bg-[#0F1714]/50 text-[#52635C] dark:text-[#94A39E] cursor-not-allowed"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#52635C] dark:text-[#94A39E] font-medium mb-1">
                    Default UPI ID
                  </label>
                  <div className="relative">
                    <CreditCard className="absolute left-3 top-2.5 h-4 w-4 text-[#1B4332] dark:text-[#40916C]" />
                    <input
                      type="text"
                      value={defaultUpiId}
                      onChange={(e) => setDefaultUpiId(e.target.value)}
                      placeholder="vpa@okhdfcbank"
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] font-data focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 bg-[#F7FAF8] dark:bg-[#0F1714] rounded-xl border border-[#E2E8E5] dark:border-[#263630] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Bell className="h-4 w-4 text-[#1B4332] dark:text-[#40916C]" />
                  <div>
                    <span className="text-xs font-semibold block">WhatsApp &amp; SMS Alerts</span>
                    <span className="text-[11px] text-[#52635C] dark:text-[#94A39E]">
                      Live collector tracking, OTPs, and digital receipts
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={notifications}
                  onChange={(e) => setNotifications(e.target.checked)}
                  className="h-4 w-4 accent-[#1B4332] dark:accent-[#40916C] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-4 py-2 rounded-xl border border-[#E2E8E5] dark:border-[#263630] text-[#DC2626] dark:text-[#F87171] hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Log Out</span>
                </button>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          )}

          {activeTab === 'addresses' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E]">
                  Pickup Locations
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddAddress(true)}
                  className="px-3 py-1.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Address</span>
                </button>
              </div>

              {showAddAddress && (
                <form
                  onSubmit={handleAddAddress}
                  className="p-4 bg-[#EEF4F0] dark:bg-[#20302A] rounded-xl border border-[#1B4332]/25 dark:border-[#40916C]/30 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">New Doorstep Address</span>
                    <button
                      type="button"
                      onClick={() => setShowAddAddress(false)}
                      aria-label="Close new address form"
                      className="min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center text-[#52635C] dark:text-[#94A39E] cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      className="p-2 rounded-lg border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420]"
                    >
                      <option value="Home">Home</option>
                      <option value="Office">Office</option>
                      <option value="Warehouse">Shop / Studio</option>
                    </select>
                    <input
                      type="text"
                      value={newPincode}
                      onChange={(e) => setNewPincode(e.target.value)}
                      placeholder="Pincode"
                      className="p-2 rounded-lg border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] font-data"
                      required
                    />
                  </div>

                  <input
                    type="text"
                    value={newAddressLine}
                    onChange={(e) => setNewAddressLine(e.target.value)}
                    placeholder="Flat / House No, Apartment, Street"
                    className="w-full p-2 rounded-lg border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420]"
                    required
                  />
                  <input
                    type="text"
                    value={newLandmark}
                    onChange={(e) => setNewLandmark(e.target.value)}
                    placeholder="Landmark (optional)"
                    className="w-full p-2 rounded-lg border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420]"
                  />

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddAddress(false)}
                      className="px-3 py-1.5 rounded-lg border border-[#E2E8E5] dark:border-[#263630] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] font-semibold cursor-pointer"
                    >
                      Save Address
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {user.savedAddresses.map((addr) => (
                  <div
                    key={addr.id}
                    className={`p-4 rounded-xl border flex items-start justify-between gap-3 ${
                      addr.isDefault
                        ? 'bg-[#EEF4F0] dark:bg-[#20302A] border-[#1B4332] dark:border-[#40916C]'
                        : 'bg-[#F7FAF8] dark:bg-[#0F1714] border-[#E2E8E5] dark:border-[#263630]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs">{addr.label}</span>
                        {addr.isDefault && (
                          <span className="text-[11px] font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#52635C] dark:text-[#94A39E]">{addr.addressLine}</p>
                      <p className="text-[11px] text-[#52635C] dark:text-[#94A39E] font-data">
                        {addr.city} - {addr.pincode}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefaultAddress(addr.id)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-[#E2E8E5] dark:border-[#263630] cursor-pointer"
                        >
                          Set Default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(addr.id)}
                        disabled={user.savedAddresses.length <= 1}
                        className="p-1.5 rounded-lg text-[#52635C] hover:text-[#DC2626] dark:hover:text-[#F87171] cursor-pointer disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="divide-y divide-[#E2E8E5] dark:divide-[#263630] border border-[#E2E8E5] dark:border-[#263630] rounded-xl overflow-hidden bg-[#F7FAF8] dark:bg-[#0F1714]">
              {PAST_PICKUPS.map((pickup) => (
                <div key={pickup.id} className="p-4 flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-data font-bold text-xs">{pickup.id}</span>
                      <span className="text-[11px] font-semibold text-[#16A34A] dark:text-[#4ADE80] flex items-center gap-1">
                        <CheckCircle className="h-3 w-3" />
                        Completed
                      </span>
                    </div>
                    <p className="text-xs text-[#52635C] dark:text-[#94A39E] mt-0.5">
                      {pickup.date} · {pickup.itemsCount} categories weighed
                    </p>
                    <p className="text-[11px] text-[#52635C] dark:text-[#94A39E]">
                      Collector: {pickup.collectorName}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-data font-bold text-[#D97706] dark:text-[#FBBF24] text-sm">
                      +₹{pickup.payoutInr.toFixed(2)}
                    </div>
                    <div className="text-[11px] font-data text-[#52635C] dark:text-[#94A39E]">
                      {pickup.totalWeightKg} kg
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 px-6 bg-[#F7FAF8] dark:bg-[#0F1714] border-t border-[#E2E8E5] dark:border-[#263630] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] font-semibold text-xs cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
