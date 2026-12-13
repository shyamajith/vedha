'use client';

import { useState } from 'react';
import { Calendar, Plus, Search, Trash2, UserPlus } from 'lucide-react';
import { createClientRecord, deleteClientRecord } from '@/lib/inventory/service';

export default function AdminClientsView({ clients, orders, onRefresh }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClientId, setSelectedClientId] = useState(clients[0]?.id || null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [clientName, setClientName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const query = searchQuery.trim().toLowerCase();
  const filteredClients = clients.filter((c) => {
    if (!query) return true;
    return (
      (c.clientName || '').toLowerCase().includes(query) ||
      (c.contactPerson || '').toLowerCase().includes(query) ||
      (c.city || '').toLowerCase().includes(query) ||
      (c.phone || '').toLowerCase().includes(query)
    );
  });

  const activeClient =
    clients.find((c) => c.id === selectedClientId) || filteredClients[0] || null;

  const activeClientOrders = activeClient
    ? orders.filter((o) => o.clientId === activeClient.id)
    : [];

  const handleAddClient = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    try {
      const created = await createClientRecord({
        clientName,
        contactPerson,
        phone,
        city,
        notes,
      });
      setClientName('');
      setContactPerson('');
      setPhone('');
      setCity('');
      setNotes('');
      setShowAddForm(false);
      setSelectedClientId(created.id);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to add client.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClient = async (client) => {
    if (
      !window.confirm(
        `Delete client "${client.clientName}" and their order history? This cannot be undone.`
      )
    ) {
      return;
    }
    try {
      await deleteClientRecord(client.id);
      if (selectedClientId === client.id) setSelectedClientId(null);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to delete client.');
    }
  };

  const inputCls =
    'h-11 w-full bg-[#FAF6F0] border border-[#210817]/25 px-3 text-sm text-[#210817] focus:border-[#C9A227] focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#C9A227]/30 pb-5">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#C9A227]">
            RETAIL JEWELLER DIRECTORY
          </p>
          <h1 className="font-serif-display text-3xl text-[#F5EFE6]">
            Clients & Order History ({clients.length})
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="min-h-[48px] px-5 py-2.5 bg-[#C9A227] text-[#12050D] text-xs font-bold tracking-[0.16em] uppercase hover:bg-[#d9b23a] inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {showAddForm ? 'Close Form' : 'Add New Client'}
        </button>
      </div>

      {errorMsg && (
        <div role="alert" className="bg-[#210817] border border-[#C9A227] p-3.5 text-sm">
          {errorMsg}
        </div>
      )}

      {/* Add New Client Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddClient}
          className="bg-[#F5EFE6] text-[#210817] border border-[#C9A227] p-5 sm:p-6 space-y-4"
        >
          <h2 className="font-serif-display text-2xl">Add New Client</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label
                htmlFor="new-client-name"
                className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#210817]/75 mb-1"
              >
                Client / Jeweller Name *
              </label>
              <input
                id="new-client-name"
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Shree Jewellers"
                className={inputCls}
              />
            </div>

            <div>
              <label
                htmlFor="new-client-contact"
                className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#210817]/75 mb-1"
              >
                Contact Person
              </label>
              <input
                id="new-client-contact"
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label
                htmlFor="new-client-phone"
                className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#210817]/75 mb-1"
              >
                Phone
              </label>
              <input
                id="new-client-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label
                htmlFor="new-client-city"
                className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#210817]/75 mb-1"
              >
                City
              </label>
              <input
                id="new-client-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex-1">
              <label
                htmlFor="new-client-notes"
                className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#210817]/75 mb-1"
              >
                Notes (Optional)
              </label>
              <input
                id="new-client-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferences or meeting notes"
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-6 bg-[#210817] text-[#F5EFE6] border border-[#C9A227] text-xs font-semibold tracking-[0.16em] uppercase inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="h-4 w-4 text-[#C9A227]" aria-hidden="true" />
              {saving ? 'Saving...' : 'Save Client'}
            </button>
          </div>
        </form>
      )}

      {/* Split View: Existing Clients List (Left) & Selected Client Order History (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Clients List */}
        <div className="lg:col-span-5 space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#F5EFE6]/50"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search client name, city, or phone..."
              className="h-11 w-full bg-[#210817] border border-[#C9A227]/35 pl-10 pr-3 text-sm text-[#F5EFE6] placeholder:text-[#F5EFE6]/45"
            />
          </div>

          <div className="bg-[#F5EFE6] text-[#210817] border border-[#C9A227]/50 divide-y divide-[#DFD5C5]">
            {filteredClients.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#210817]/70">
                No clients recorded yet. Click <strong>Add New Client</strong> when onboarding a retail jeweller.
              </div>
            ) : (
              filteredClients.map((client) => {
                const clientOrders = orders.filter((o) => o.clientId === client.id);
                const isSelected = activeClient?.id === client.id;

                return (
                  <button
                    key={client.id}
                    type="button"
                    onClick={() => setSelectedClientId(client.id)}
                    className={`w-full text-left p-4 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#210817] text-[#F5EFE6]' : 'hover:bg-[#FAF6F0]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-base truncate">{client.clientName}</p>
                      <p
                        className={`text-xs truncate ${
                          isSelected ? 'text-[#F5EFE6]/75' : 'text-[#210817]/65'
                        }`}
                      >
                        {[client.contactPerson, client.city, client.phone].filter(Boolean).join(' · ') ||
                          'No contact details'}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 px-2.5 py-1 text-[11px] font-semibold uppercase border ${
                        isSelected
                          ? 'border-[#C9A227] text-[#C9A227]'
                          : 'border-[#210817]/25 text-[#210817]/75'
                      }`}
                    >
                      {clientOrders.length} {clientOrders.length === 1 ? 'Order' : 'Orders'}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Client Detail & Order History */}
        <div className="lg:col-span-7">
          {!activeClient ? (
            <div className="bg-[#210817] border border-[#C9A227]/30 p-10 text-center text-sm text-[#F5EFE6]/70">
              Select a client from the list to inspect their order history.
            </div>
          ) : (
            <div className="bg-[#F5EFE6] text-[#210817] border border-[#C9A227]/50 p-5 sm:p-6 space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-[#DFD5C5] pb-4">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#C9A227]">
                    CLIENT PROFILE & HISTORY
                  </p>
                  <h2 className="font-serif-display text-2xl sm:text-3xl text-[#210817]">
                    {activeClient.clientName}
                  </h2>
                  <p className="mt-1 text-xs text-[#210817]/75">
                    {[activeClient.contactPerson, activeClient.phone, activeClient.city]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {activeClient.notes && (
                    <p className="mt-1.5 text-xs text-[#210817]/65 italic">{activeClient.notes}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteClient(activeClient)}
                  aria-label={`Delete ${activeClient.clientName}`}
                  className="h-9 px-3 border border-[#210817]/25 text-xs text-[#210817]/70 hover:bg-[#210817] hover:text-[#F5EFE6] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              </div>

              <div>
                <h3 className="text-xs font-bold tracking-[0.16em] uppercase text-[#210817]/75 mb-3">
                  Orders History ({activeClientOrders.length})
                </h3>

                {activeClientOrders.length === 0 ? (
                  <div className="bg-[#FAF6F0] border border-[#DFD5C5] p-6 text-center text-sm text-[#210817]/65">
                    No orders recorded for this client yet. Orders saved during catalogue selection exports will appear here automatically.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activeClientOrders.map((order) => (
                      <div
                        key={order.id}
                        className="bg-[#FAF6F0] border border-[#DFD5C5] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFD5C5] pb-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#210817]">
                            <Calendar className="h-3.5 w-3.5 text-[#C9A227]" aria-hidden="true" />
                            {new Date(order.orderDate).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </span>
                          <span className="text-xs font-semibold text-[#210817]/80">
                            {order.totalDesigns} Designs · {order.totalUnits} Units
                          </span>
                        </div>

                        {order.referenceNote && (
                          <p className="text-xs text-[#210817]/75">
                            Note: {order.referenceNote}
                          </p>
                        )}

                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="text-[10px] uppercase tracking-wider text-[#210817]/60 border-b border-[#DFD5C5]">
                                <th className="py-1.5 pr-3">Design ID</th>
                                <th className="py-1.5 pr-3">Category</th>
                                <th className="py-1.5 pr-3">Remarks</th>
                                <th className="py-1.5 text-right">Qty</th>
                              </tr>
                            </thead>
                            <tbody>
                              {order.itemsSnapshot.map((item, idx) => (
                                <tr key={`${item.designCode}-${idx}`} className="border-b border-[#DFD5C5]/50 last:border-0">
                                  <td className="py-1.5 pr-3 font-semibold">{item.designCode}</td>
                                  <td className="py-1.5 pr-3">{item.categoryName || '—'}</td>
                                  <td className="py-1.5 pr-3 text-[#210817]/75">{item.remarks || '—'}</td>
                                  <td className="py-1.5 text-right font-bold">{item.quantity}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
