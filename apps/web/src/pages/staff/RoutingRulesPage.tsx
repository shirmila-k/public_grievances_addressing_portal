import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, GitBranch, Plus, Search } from 'lucide-react';
import {
  StaffEmptyState,
  StaffErrorState,
  StaffLoadingBlock,
} from '@/components/staff/StaffUiStates';
import { getApiErrorMessage } from '@/services/api';
import { staffService } from '@/services/staff.service';
import type { Priority } from '@/types/common';
import type {
  AdminRoutingRule,
  RoutingSuggestion,
  StaffCategory,
  StaffDepartment,
} from '@/types/staff';

export function RoutingRulesPage() {
  const [rules, setRules] = useState<AdminRoutingRule[]>([]);
  const [categories, setCategories] = useState<StaffCategory[]>([]);
  const [departments, setDepartments] = useState<StaffDepartment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Create rule state
  const [categoryId, setCategoryId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [jurisdictionCode, setJurisdictionCode] = useState('');
  const [priorityOverride, setPriorityOverride] = useState<Priority | ''>('');
  const [sortOrder, setSortOrder] = useState('1');
  const [creating, setCreating] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Routing tester state
  const [testCategoryId, setTestCategoryId] = useState('');
  const [testJurisdiction, setTestJurisdiction] = useState('');
  const [testResult, setTestResult] = useState<RoutingSuggestion | null>(null);
  const [testing, setTesting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [ruleList, catList, deptList] = await Promise.all([
        staffService.listRoutingRules(),
        staffService.listAdminCategories(),
        staffService.listAdminDepartments(),
      ]);
      setRules(ruleList);
      setCategories(catList);
      setDepartments(deptList);
      if (!categoryId && catList[0]) setCategoryId(catList[0].id);
      if (!testCategoryId && catList[0]) setTestCategoryId(catList[0].id);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [categoryId, testCategoryId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeDepartments = departments.filter((d) => d.isActive);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSuccess(null);
    setActionError(null);

    if (!categoryId || !departmentId) {
      setActionError('Select both a category and an active responsible department.');
      return;
    }

    setCreating(true);
    try {
      const created = await staffService.createRoutingRule({
        categoryId,
        departmentId,
        jurisdictionCode: jurisdictionCode.trim()
          ? jurisdictionCode.trim().toUpperCase()
          : null,
        priorityOverride: priorityOverride || null,
        sortOrder: Number.parseInt(sortOrder, 10) || 0,
        isActive: true,
      });
      setRules((prev) => [...prev, created].sort((a, b) => a.sortOrder - b.sortOrder));
      setJurisdictionCode('');
      setPriorityOverride('');
      setSuccess('Routing rule created and recorded in audit logs.');
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleToggleRule = async (rule: AdminRoutingRule) => {
    setSuccess(null);
    setActionError(null);
    setUpdatingId(rule.id);
    try {
      const updated = await staffService.updateRoutingRule(rule.id, {
        isActive: !rule.isActive,
      });
      setRules((prev) => prev.map((r) => (r.id === rule.id ? updated : r)));
      setSuccess(
        `Routing rule ${updated.isActive ? 'activated' : 'deactivated'} successfully.`,
      );
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleTestRouting = async (e: FormEvent) => {
    e.preventDefault();
    if (!testCategoryId) return;
    setActionError(null);
    setTesting(true);
    try {
      const result = await staffService.suggestRouting(
        testCategoryId,
        testJurisdiction || undefined,
      );
      setTestResult(result);
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-[#111111]">
          Category-to-Department Routing Rules
        </h1>
        <p className="mt-1 text-sm text-[#777777]">
          Configure suggested department routing by category and jurisdiction. If no active
          rule matches, reports fall back safely to general triage and are never
          rejected.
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

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Create rule */}
        <section className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-5 lg:col-span-2">
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#333333]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#111111]">
              Create Routing Rule
            </h2>
          </div>
          <form onSubmit={handleCreate} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="rule-category"
                className="mb-1.5 block text-xs font-medium text-[#111111]"
              >
                Category
              </label>
              <select
                id="rule-category"
                value={categoryId}
                disabled={creating}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rule-dept"
                className="mb-1.5 block text-xs font-medium text-[#111111]"
              >
                Responsible department
              </label>
              <select
                id="rule-dept"
                value={departmentId}
                disabled={creating}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
              >
                <option value="">Select active department</option>
                {activeDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.jurisdictionCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rule-jurisdiction"
                className="mb-1.5 block text-xs font-medium text-[#111111]"
              >
                Jurisdiction code (optional)
              </label>
              <input
                id="rule-jurisdiction"
                type="text"
                value={jurisdictionCode}
                disabled={creating}
                onChange={(e) => setJurisdictionCode(e.target.value)}
                placeholder="Blank = default fallback"
                className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] placeholder:text-[#777777] focus-visible:outline-2 focus-visible:outline-[#111111]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="rule-priority"
                  className="mb-1.5 block text-xs font-medium text-[#111111]"
                >
                  Priority override
                </label>
                <select
                  id="rule-priority"
                  value={priorityOverride}
                  disabled={creating}
                  onChange={(e) => setPriorityOverride(e.target.value as Priority | '')}
                  className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-2.5 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
                >
                  <option value="">None</option>
                  <option value="LOW">Low</option>
                  <option value="NORMAL">Normal</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT_REVIEW">Urgent Review</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="rule-order"
                  className="mb-1.5 block text-xs font-medium text-[#111111]"
                >
                  Sort order
                </label>
                <input
                  id="rule-order"
                  type="number"
                  min={0}
                  max={1000}
                  value={sortOrder}
                  disabled={creating}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={creating}
                className="h-10 cursor-pointer rounded-lg bg-[#333333] px-5 text-sm font-medium text-[#FFFFFF] hover:bg-[#111111] disabled:cursor-not-allowed disabled:bg-[#999999] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
              >
                {creating ? 'Creating…' : 'Create Rule'}
              </button>
            </div>
          </form>
        </section>

        {/* Test routing resolution */}
        <section className="rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-5">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-[#333333]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#111111]">Test Routing</h2>
          </div>
          <form onSubmit={handleTestRouting} className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="test-category"
                className="mb-1 block text-xs font-medium text-[#111111]"
              >
                Category
              </label>
              <select
                id="test-category"
                value={testCategoryId}
                onChange={(e) => setTestCategoryId(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] focus-visible:outline-2 focus-visible:outline-[#111111]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="test-jurisdiction"
                className="mb-1 block text-xs font-medium text-[#111111]"
              >
                Jurisdiction (optional)
              </label>
              <input
                id="test-jurisdiction"
                type="text"
                value={testJurisdiction}
                onChange={(e) => setTestJurisdiction(e.target.value)}
                placeholder="e.g., ZONE-NORTH"
                className="h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3 text-sm text-[#111111] placeholder:text-[#777777] focus-visible:outline-2 focus-visible:outline-[#111111]"
              />
            </div>
            <button
              type="submit"
              disabled={testing}
              className="h-9 w-full cursor-pointer rounded-lg border border-[#555555] bg-[#FFFFFF] text-sm font-medium text-[#333333] hover:bg-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-[#111111]"
            >
              {testing ? 'Checking…' : 'Preview Suggestion'}
            </button>
          </form>

          {testResult && (
            <div className="mt-4 rounded-lg border border-[#E0E0E0] bg-[#F5F5F5] p-3 text-xs text-[#111111]">
              {testResult.matched ? (
                <>
                  <p className="font-semibold">Matched Department</p>
                  <p className="mt-1">{testResult.departmentName}</p>
                  {testResult.jurisdictionCode && (
                    <p className="mt-0.5 text-[#555555]">
                      Jurisdiction: {testResult.jurisdictionCode}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="font-semibold">No Rule Matched</p>
                  <p className="mt-1 text-[#555555]">
                    Report will route to the general triage queue (never rejected).
                  </p>
                </>
              )}
            </div>
          )}
        </section>
      </div>

      {isLoading && <StaffLoadingBlock label="Loading routing rules…" />}
      {!isLoading && error && <StaffErrorState message={error} onRetry={loadData} />}

      {!isLoading && !error && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-[#333333]" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-[#111111]">
              Configured Rules ({rules.length})
            </h2>
          </div>

          {rules.length === 0 ? (
            <StaffEmptyState
              title="No routing rules configured"
              description="All incoming reports will safely route to general triage until active rules are added."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E0E0E0] bg-[#FFFFFF]">
              <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E0E0E0] bg-[#F5F5F5] text-xs font-semibold uppercase tracking-wider text-[#555555]">
                    <th scope="col" className="px-4 py-3">
                      Order
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Category
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Department
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Jurisdiction
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Priority Override
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E0E0E0]">
                  {rules.map((rule) => (
                    <tr key={rule.id} className="hover:bg-[#F5F5F5]">
                      <td className="px-4 py-3 font-mono text-xs text-[#555555]">
                        {rule.sortOrder}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#111111]">
                        {rule.categoryName ?? rule.categoryCode}
                      </td>
                      <td className="px-4 py-3 text-[#333333]">
                        {rule.departmentName ?? rule.departmentId}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#555555]">
                        {rule.jurisdictionCode ?? 'DEFAULT'}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#555555]">
                        {rule.priorityOverride ?? 'None'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={[
                            'inline-flex rounded-lg border px-2.5 py-0.5 text-xs font-medium',
                            rule.isActive
                              ? 'border-[#333333] bg-[#333333] text-[#FFFFFF]'
                              : 'border-[#555555] border-dashed bg-[#FFFFFF] text-[#555555]',
                          ].join(' ')}
                        >
                          {rule.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={updatingId === rule.id}
                          onClick={() => void handleToggleRule(rule)}
                          className="h-8 cursor-pointer rounded-lg border border-[#555555] bg-[#FFFFFF] px-3 text-xs font-medium text-[#333333] hover:bg-[#F5F5F5] disabled:cursor-not-allowed disabled:text-[#999999] focus-visible:outline-2 focus-visible:outline-[#111111]"
                        >
                          {rule.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
