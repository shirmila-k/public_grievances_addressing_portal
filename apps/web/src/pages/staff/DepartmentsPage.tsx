import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Building2, CheckCircle2, Edit3, Plus, Save, X } from 'lucide-react';
import {
  StaffEmptyState,
  StaffErrorState,
  StaffLoadingBlock,
} from '@/components/staff/StaffUiStates';
import { getApiErrorMessage } from '@/services/api';
import { staffService } from '@/services/staff.service';
import type { StaffCategory, StaffDepartment } from '@/types/staff';

export function DepartmentsPage() {
  const [departments, setDepartments] = useState<StaffDepartment[]>([]);
  const [categories, setCategories] = useState<StaffCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Create form
  const [newName, setNewName] = useState('');
  const [newJurisdiction, setNewJurisdiction] = useState('');
  const [creating, setCreating] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editJurisdiction, setEditJurisdiction] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [depts, cats] = await Promise.all([
        staffService.listAdminDepartments(),
        staffService.listAdminCategories(),
      ]);
      setDepartments(depts);
      setCategories(cats);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSuccess(null);
    setActionError(null);

    if (newName.trim().length < 2 || newJurisdiction.trim().length < 2) {
      setActionError('Enter a department name and jurisdiction code (min 2 characters).');
      return;
    }

    setCreating(true);
    try {
      const created = await staffService.createDepartment({
        name: newName.trim(),
        jurisdictionCode: newJurisdiction.trim().toUpperCase(),
        isActive: true,
      });
      setDepartments((prev) => [...prev, created]);
      setNewName('');
      setNewJurisdiction('');
      setSuccess(`Department "${created.name}" created and recorded in audit logs.`);
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleSaveEdit = async (id: string) => {
    setSuccess(null);
    setActionError(null);
    setSavingId(id);
    try {
      const updated = await staffService.updateDepartment(id, {
        name: editName.trim(),
        jurisdictionCode: editJurisdiction.trim().toUpperCase(),
      });
      setDepartments((prev) => prev.map((d) => (d.id === id ? updated : d)));
      setEditingId(null);
      setSuccess(`Department "${updated.name}" updated.`);
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleActive = async (dept: StaffDepartment) => {
    setSuccess(null);
    setActionError(null);
    setSavingId(dept.id);
    try {
      const updated = await staffService.updateDepartment(dept.id, {
        isActive: !dept.isActive,
      });
      setDepartments((prev) => prev.map((d) => (d.id === dept.id ? updated : d)));
      setSuccess(
        `Department "${updated.name}" is now ${updated.isActive ? 'active' : 'inactive'}.`,
      );
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-[#111111]">
          Department Management
        </h1>
        <p className="mt-1 text-sm text-[#777777]">
          Create, update, and activate or deactivate departments. Changes are recorded in
          the audit log.
        </p>
      </header>

      {success && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-[#333333] bg-[#FFFFFF] px-4 py-3 text-sm font-medium text-[#111111]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#333333]" aria-hidden="true" />
          <span>{success}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-[#555555] bg-[#F5F5F5] px-4 py-3 text-sm text-[#111111]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-[#333333]" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Create department form */}
      <section className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-5">
        <div className="flex items-center gap-2">
          <Plus className="h-4 w-4 text-[#333333]" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#111111]">Create Department</h2>
        </div>
        <form onSubmit={handleCreate} className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="dept-name"
              className="mb-1.5 block text-xs font-medium text-[#111111]"
            >
              Department name
            </label>
            <input
              id="dept-name"
              type="text"
              required
              disabled={creating}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Street Lighting"
              className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] placeholder:text-[#777777] focus-visible:outline-2 focus-visible:outline-[#111111]"
            />
          </div>
          <div>
            <label
              htmlFor="dept-jurisdiction"
              className="mb-1.5 block text-xs font-medium text-[#111111]"
            >
              Jurisdiction code
            </label>
            <input
              id="dept-jurisdiction"
              type="text"
              required
              disabled={creating}
              value={newJurisdiction}
              onChange={(e) => setNewJurisdiction(e.target.value)}
              placeholder="e.g., ZONE-NORTH"
              className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] placeholder:text-[#777777] focus-visible:outline-2 focus-visible:outline-[#111111]"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={creating}
              className="h-10 w-full cursor-pointer rounded-lg bg-[#333333] px-4 text-sm font-medium text-[#FFFFFF] hover:bg-[#111111] disabled:cursor-not-allowed disabled:bg-[#999999] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] sm:w-auto"
            >
              {creating ? 'Creating…' : 'Create Department'}
            </button>
          </div>
        </form>
      </section>

      {isLoading && <StaffLoadingBlock label="Loading departments and categories…" />}
      {!isLoading && error && <StaffErrorState message={error} onRetry={loadData} />}

      {!isLoading && !error && (
        <>
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#333333]" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-[#111111]">
                Departments ({departments.length})
              </h2>
            </div>
            {departments.length === 0 ? (
              <StaffEmptyState
                title="No departments configured"
                description="Create your first department above to enable routing and scoped review queues."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#E0E0E0] bg-[#FFFFFF]">
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E0E0E0] bg-[#F5F5F5] text-xs font-semibold uppercase tracking-wider text-[#555555]">
                      <th scope="col" className="px-4 py-3">
                        Name
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Jurisdiction
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E0E0]">
                    {departments.map((dept) => {
                      const isEditing = editingId === dept.id;
                      return (
                        <tr key={dept.id} className="hover:bg-[#F5F5F5]">
                          <td className="px-4 py-3 font-medium text-[#111111]">
                            {isEditing ? (
                              <input
                                type="text"
                                aria-label="Edit department name"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="h-9 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-2.5 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
                              />
                            ) : (
                              dept.name
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-[#333333]">
                            {isEditing ? (
                              <input
                                type="text"
                                aria-label="Edit jurisdiction code"
                                value={editJurisdiction}
                                onChange={(e) => setEditJurisdiction(e.target.value)}
                                className="h-9 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-2.5 text-xs text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
                              />
                            ) : (
                              dept.jurisdictionCode
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={[
                                'inline-flex rounded-lg border px-2.5 py-0.5 text-xs font-medium',
                                dept.isActive
                                  ? 'border-[#333333] bg-[#333333] text-[#FFFFFF]'
                                  : 'border-[#555555] border-dashed bg-[#FFFFFF] text-[#555555]',
                              ].join(' ')}
                            >
                              {dept.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-2">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={savingId === dept.id}
                                    onClick={() => void handleSaveEdit(dept.id)}
                                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-[#333333] px-3 text-xs font-medium text-[#FFFFFF] hover:bg-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
                                  >
                                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingId(null)}
                                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#555555] bg-[#FFFFFF] px-2.5 text-xs font-medium text-[#333333] hover:bg-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-[#111111]"
                                  >
                                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingId(dept.id);
                                      setEditName(dept.name);
                                      setEditJurisdiction(dept.jurisdictionCode);
                                    }}
                                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#555555] bg-[#FFFFFF] px-2.5 text-xs font-medium text-[#333333] hover:bg-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-[#111111]"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    disabled={savingId === dept.id}
                                    onClick={() => void handleToggleActive(dept)}
                                    className="h-8 cursor-pointer rounded-lg border border-[#555555] bg-[#FFFFFF] px-3 text-xs font-medium text-[#333333] hover:bg-[#F5F5F5] disabled:cursor-not-allowed disabled:text-[#999999] focus-visible:outline-2 focus-visible:outline-[#111111]"
                                  >
                                    {dept.isActive ? 'Deactivate' : 'Activate'}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-[#111111]">
              Registered Categories ({categories.length})
            </h2>
            <p className="text-xs text-[#777777]">
              Uses the canonical shared category codes to prevent duplicates.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-4"
                >
                  <p className="font-mono text-xs font-semibold text-[#555555]">
                    {cat.code}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#111111]">{cat.name}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#777777]">
                    {cat.description}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
