import React, { useEffect, useState } from 'react';
import { Briefcase, DollarSign, ReceiptText, UserPlus, UsersRound, WalletCards } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useWorkspaceData } from '../../../context/WorkspaceDataContext';
import { Badge, Button, Card, Input, Modal, Tabs } from '../../atoms';

type OperationsView = 'overview' | 'staff' | 'services' | 'invoices' | 'expenses';

interface StaffMember {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: string;
  labour_rate: number;
  active: boolean;
}

const OperationsTab: React.FC = () => {
  const { workspaceId } = useWorkspaceData();
  const [view, setView] = useState<OperationsView>('overview');
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [staffModal, setStaffModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Staff');
  const [labourRate, setLabourRate] = useState('0');
  const [serviceModal, setServiceModal] = useState(false);
  const [editingService, setEditingService] = useState<any | null>(null);
  const [serviceName, setServiceName] = useState('');
  const [serviceCategory, setServiceCategory] = useState('General');
  const [serviceDescription, setServiceDescription] = useState('');
  const [servicePrice, setServicePrice] = useState('0');
  const [serviceDuration, setServiceDuration] = useState('60');

  const loadData = async () => {
    if (!workspaceId) return;
    setLoading(true);
    const [staffResult, serviceResult, invoiceResult, paymentResult, expenseResult] = await Promise.all([
      supabase.from('staff').select('*').eq('workspace_id', workspaceId).order('name'),
      supabase.from('services').select('*').eq('workspace_id', workspaceId).order('name'),
      supabase.from('invoices').select('*').eq('workspace_id', workspaceId).order('created_at', { ascending: false }),
      supabase.from('payments').select('*').eq('workspace_id', workspaceId).order('received_at', { ascending: false }),
      supabase.from('expenses').select('*').eq('workspace_id', workspaceId).order('expense_date', { ascending: false }),
    ]);
    setStaff(staffResult.data || []);
    setServices(serviceResult.data || []);
    setInvoices(invoiceResult.data || []);
    setPayments(paymentResult.data || []);
    setExpenses(expenseResult.data || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [workspaceId]);

  const openStaff = (member?: StaffMember) => {
    setEditingStaff(member || null);
    setName(member?.name || '');
    setPhone(member?.phone || '');
    setEmail(member?.email || '');
    setRole(member?.role || 'Staff');
    setLabourRate(String(member?.labour_rate || 0));
    setStaffModal(true);
  };

  const openService = (service?: any) => {
    setEditingService(service || null);
    setServiceName(service?.name || '');
    setServiceCategory(service?.category || 'General');
    setServiceDescription(service?.description || '');
    setServicePrice(String(service?.base_price || 0));
    setServiceDuration(String(service?.duration_minutes || 60));
    setServiceModal(true);
  };

  const deleteStaff = async (member: StaffMember) => {
    if (!window.confirm(`Remove ${member.name}?`)) return;
    await supabase.from('staff').delete().eq('id', member.id);
    loadData();
  };

  const revenue = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const cost = expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
  const outstanding = invoices
    .filter(invoice => invoice.status !== 'paid')
    .reduce((sum, invoice) => sum + Math.max(0, Number(invoice.total || 0) - Number(invoice.amount_paid || 0)), 0);

  const printInvoice = (invoice: any) => {
    const popup = window.open('', '_blank', 'width=900,height=700');
    if (!popup) return;
    popup.document.write(`<html><head><title>Invoice ${invoice.invoice_number}</title><style>body{font-family:Arial;padding:48px;color:#111827}.head{display:flex;justify-content:space-between;border-bottom:1px solid #ddd;padding-bottom:24px}.total{text-align:right;font-size:24px;margin-top:32px}@media print{button{display:none}}</style></head><body><div class="head"><div><h1>Invoice</h1><p>${invoice.invoice_number}</p></div><div><strong>Issue date</strong><br/>${invoice.issue_date || ''}<br/><strong>Due date</strong><br/>${invoice.due_date || ''}</div></div><p>${invoice.notes || ''}</p><table width="100%"><tr><th align="left">Description</th><th align="right">Amount</th></tr><tr><td>Booking / service charges</td><td align="right">${Number(invoice.total || 0).toFixed(2)}</td></tr></table><div class="total">Total: ${Number(invoice.total || 0).toFixed(2)}</div><button onclick="print()">Print / Save PDF</button></body></html>`);
    popup.document.close();
  };

  const shareWhatsApp = (invoice: any) => {
    const text = `Invoice ${invoice.invoice_number}: ${Number(invoice.total || 0).toFixed(2)}. Outstanding: ${Math.max(0, Number(invoice.total || 0) - Number(invoice.amount_paid || 0)).toFixed(2)}.`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="h-full bg-bg-subtle p-4 text-fg-primary sm:p-6 lg:p-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-primary-700 dark:text-primary-300">Jobs and finance</p>
          <h1 className="mt-1 text-2xl font-semibold">Operations</h1>
          <p className="mt-1 text-sm text-fg-secondary">Manage staff, invoices, payments and expenses.</p>
        </div>
        <Tabs
          tabs={[
            { id: 'overview', label: 'Overview' },
            { id: 'staff', label: 'Staff' },
            { id: 'services', label: 'Services' },
            { id: 'invoices', label: 'Invoices' },
            { id: 'expenses', label: 'Expenses' },
          ]}
          activeTab={view}
          onChange={id => setView(id as OperationsView)}
          variant="segment"
          size="sm"
        />
      </div>

      {loading ? (
        <div className="flex h-48 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-600 border-t-transparent" /></div>
      ) : view === 'overview' ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'Revenue received', value: revenue.toFixed(2), icon: DollarSign, className: 'bg-mint' },
            { label: 'Outstanding', value: outstanding.toFixed(2), icon: WalletCards, className: 'bg-blush' },
            { label: 'Expenses', value: cost.toFixed(2), icon: ReceiptText, className: 'bg-sky' },
            { label: 'Net cash position', value: (revenue - cost).toFixed(2), icon: Briefcase, className: 'bg-lavender' },
          ].map(stat => (
            <Card key={stat.label} padding="lg" className={stat.className}>
              <div className="flex items-start justify-between">
                <div><p className="text-xs font-medium text-fg-secondary">{stat.label}</p><p className="mt-2 text-2xl font-semibold">{stat.value}</p></div>
                <stat.icon className="h-5 w-5 text-fg-secondary" />
              </div>
            </Card>
          ))}
        </div>
      ) : view === 'staff' ? (
        <Card padding="none" className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border-default p-4">
            <div><p className="font-semibold">Team members</p><p className="text-xs text-fg-muted">{staff.length} staff records</p></div>
            <Button size="sm" leftIcon={<UserPlus className="h-4 w-4" />} onClick={() => openStaff()}>Add staff</Button>
          </div>
          <div className="divide-y divide-border-default">
            {staff.length === 0 ? <div className="p-10 text-center text-sm text-fg-muted">No staff members yet.</div> : staff.map(member => (
              <button key={member.id} type="button" onClick={() => openStaff(member)} className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-bg-subtle">
                <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-lavender text-violet"><UsersRound className="h-5 w-5" /></span><div><p className="font-semibold">{member.name}</p><p className="text-xs text-fg-muted">{member.role} · {member.phone || member.email || 'No contact'}</p></div></div>
                <div className="flex items-center gap-3"><Badge variant={member.active ? 'success' : 'default'}>{member.active ? 'Active' : 'Inactive'}</Badge><span className="text-sm font-semibold">{Number(member.labour_rate || 0).toFixed(2)} / hr</span><span role="button" onClick={event => { event.stopPropagation(); deleteStaff(member); }} className="rounded-lg px-2 py-1 text-xs font-semibold text-state-error hover:bg-red-50 dark:hover:bg-red-950/30">Remove</span></div>
              </button>
            ))}
          </div>
        </Card>
      ) : view === 'services' ? (
        <Card padding="none" className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border-default p-4">
            <div><p className="font-semibold">Service catalogue</p><p className="text-xs text-fg-muted">{services.length} services</p></div>
            <Button size="sm" leftIcon={<UserPlus className="h-4 w-4" />} onClick={() => openService()}>Add service</Button>
          </div>
          <div className="divide-y divide-border-default">
            {services.length === 0 ? <div className="p-10 text-center text-sm text-fg-muted">No services yet. Add cleaning, repair or other sellable services.</div> : services.map(service => (
              <button key={service.id} type="button" onClick={() => openService(service)} className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-bg-subtle">
                <div><p className="font-semibold">{service.name}</p><p className="text-xs text-fg-muted">{service.category} · {service.duration_minutes} min · {service.description || 'No description'}</p></div>
                <div className="flex items-center gap-3"><Badge variant={service.active ? 'success' : 'default'}>{service.active ? 'Active' : 'Inactive'}</Badge><span className="text-sm font-semibold">{Number(service.base_price || 0).toFixed(2)}</span></div>
              </button>
            ))}
          </div>
        </Card>
      ) : view === 'invoices' ? (
        <Card padding="none" className="overflow-hidden">
          <div className="divide-y divide-border-default">
            {invoices.length === 0 ? <div className="p-10 text-center text-sm text-fg-muted">No invoices created yet.</div> : invoices.map(invoice => (
              <div key={invoice.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div><p className="font-semibold">{invoice.invoice_number}</p><p className="text-xs text-fg-muted">{invoice.issue_date} · {invoice.status}</p></div>
                <div className="flex items-center gap-2"><span className="mr-2 font-semibold">{Number(invoice.total || 0).toFixed(2)}</span><Button size="sm" variant="outline" onClick={() => printInvoice(invoice)}>Print / PDF</Button><Button size="sm" variant="outline" onClick={() => shareWhatsApp(invoice)}>WhatsApp</Button></div>
              </div>
            ))}
          </div>
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="divide-y divide-border-default">
            {expenses.length === 0 ? <div className="p-10 text-center text-sm text-fg-muted">No expenses recorded yet.</div> : expenses.map(expense => (
              <div key={expense.id} className="flex items-center justify-between px-5 py-4"><div><p className="font-semibold">{expense.category}</p><p className="text-xs text-fg-muted">{expense.description || expense.supplier || expense.expense_date}</p></div><span className="font-semibold">{Number(expense.amount || 0).toFixed(2)}</span></div>
            ))}
          </div>
        </Card>
      )}

      <Modal isOpen={staffModal} onClose={() => setStaffModal(false)} title={editingStaff ? 'Edit Staff Member' : 'Add Staff Member'} size="md" footer={<><Button variant="ghost" onClick={() => setStaffModal(false)}>Cancel</Button><Button type="submit" form="staff-form">{editingStaff ? 'Save Changes' : 'Add Staff'}</Button></>}>
        <form id="staff-form" className="space-y-4" onSubmit={async event => {
          event.preventDefault();
          if (!workspaceId || !name.trim()) return;
          const payload = { workspace_id: workspaceId, name: name.trim(), phone: phone.trim() || null, email: email.trim() || null, role: role.trim() || 'Staff', labour_rate: Number(labourRate) || 0, active: editingStaff?.active ?? true };
          const result = editingStaff ? await supabase.from('staff').update(payload).eq('id', editingStaff.id) : await supabase.from('staff').insert(payload);
          if (!result.error) { setStaffModal(false); loadData(); }
        }}>
          <Input label="Full name" value={name} onChange={event => setName(event.target.value)} required />
          <div className="grid grid-cols-2 gap-4"><Input label="Phone" value={phone} onChange={event => setPhone(event.target.value)} /><Input label="Email" type="email" value={email} onChange={event => setEmail(event.target.value)} /></div>
          <div className="grid grid-cols-2 gap-4"><Input label="Role" value={role} onChange={event => setRole(event.target.value)} /><Input label="Labour rate / hour" type="number" min="0" step="0.01" value={labourRate} onChange={event => setLabourRate(event.target.value)} /></div>
        </form>
      </Modal>
      <Modal isOpen={serviceModal} onClose={() => setServiceModal(false)} title={editingService ? 'Edit Service' : 'Add Service'} size="md" footer={<><Button variant="ghost" onClick={() => setServiceModal(false)}>Cancel</Button>{editingService && <Button variant="outline" onClick={async () => { if (window.confirm(`Delete ${editingService.name}?`)) { await supabase.from('services').delete().eq('id', editingService.id); setServiceModal(false); loadData(); } }}>Delete</Button>}<Button type="submit" form="service-form">{editingService ? 'Save Changes' : 'Add Service'}</Button></>}>
        <form id="service-form" className="space-y-4" onSubmit={async event => {
          event.preventDefault();
          if (!workspaceId || !serviceName.trim()) return;
          const payload = { workspace_id: workspaceId, name: serviceName.trim(), category: serviceCategory.trim() || 'General', description: serviceDescription.trim() || null, base_price: Number(servicePrice) || 0, duration_minutes: Number(serviceDuration) || 60, active: editingService?.active ?? true };
          const result = editingService ? await supabase.from('services').update(payload).eq('id', editingService.id) : await supabase.from('services').insert(payload);
          if (!result.error) { setServiceModal(false); loadData(); }
        }}>
          <Input label="Service name" value={serviceName} onChange={event => setServiceName(event.target.value)} placeholder="Deep cleaning" required />
          <div className="grid grid-cols-2 gap-4"><Input label="Category" value={serviceCategory} onChange={event => setServiceCategory(event.target.value)} /><Input label="Duration (minutes)" type="number" min="0" value={serviceDuration} onChange={event => setServiceDuration(event.target.value)} /></div>
          <Input label="Base price" type="number" min="0" step="0.01" value={servicePrice} onChange={event => setServicePrice(event.target.value)} />
          <Input label="Description" value={serviceDescription} onChange={event => setServiceDescription(event.target.value)} placeholder="What is included in this service" />
        </form>
      </Modal>
    </div>
  );
};

export default OperationsTab;
