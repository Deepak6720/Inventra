import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  Edit2,
  Trash2,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { FileSpreadsheet, FileText, Download, QrCode } from "lucide-react";
import toast from "react-hot-toast";
import api from "../api/axios";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";

const SkeletonRow = () => (
  <tr className="animate-pulse">
    {Array(8)
      .fill(0)
      .map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-gray-100 rounded w-full"></div>
        </td>
      ))}
  </tr>
);

const SortIcon = ({ column, sortBy, sortOrder }) => {
  if (sortBy !== column)
    return <ChevronsUpDown size={13} className="text-gray-300 shrink-0" />;
  return sortOrder === "asc" ? (
    <ChevronUp size={13} className="text-blue-500 shrink-0" />
  ) : (
    <ChevronDown size={13} className="text-blue-500 shrink-0" />
  );
};

const InventoryPage = () => {
  const { user } = useAuth();

  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("year");
  const [sortOrder, setSortOrder] = useState("asc");
  const LIMIT = 50;

  const [qrItem, setQrItem] = useState(null);
  const [qrUrl, setQrUrl] = useState(null);
  const [isExporting, setIsExporting] = useState("");
  const [qrLoading, setQrLoading] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [isSaving, setIsSaving] = useState(false);

  const [deletingId, setDeletingId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: [
      "inventory",
      search,
      yearFilter,
      statusFilter,
      page,
      sortBy,
      sortOrder,
    ],
    queryFn: async () => {
      const params = new URLSearchParams({
        page,
        limit: LIMIT,
        sortBy,
        sortOrder,
        ...(search && { search }),
        ...(yearFilter && { year: yearFilter }),
        ...(statusFilter && { status: statusFilter }),
      });
      const res = await api.get(`/inventory?${params}`);
      return res.data;
    },
    keepPreviousData: true,
  });

  const handleSearch = (e) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortOrder("asc");
    }
    setPage(1);
  };

  const clearFilters = () => {
    setSearch("");
    setSearchInput("");
    setYearFilter("");
    setStatusFilter("");
    setPage(1);
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setEditForm({
      itemName: item.itemName || "",
      nivNumber: item.nivItem?.nivNumber || "",
      lpRef: item.lpRef || "",
      unit: item.unit || "",
      quantity: item.quantity ?? "",
      year: item.year ?? "",
      status: item.status || "active",
    });
  };

  const saveEdit = async (id) => {
    setIsSaving(true);
    try {
      await api.put(`/inventory/${id}`, editForm);
      toast.success("Item updated successfully");
      setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    } catch (err) {
      toast.error(err.response?.data?.error || "Update failed");
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    setIsDeleting(true);
    try {
      await api.delete(`/inventory/${deletingId}`);
      toast.success("Item deleted");
      setDeletingId(null);
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    } catch (err) {
      toast.error(err.response?.data?.error || "Delete failed");
    } finally {
      setIsDeleting(false);
    }
  };

  const exportFile = async (format) => {
    setIsExporting(format);
    try {
      const params = new URLSearchParams({
        ...(search && { search }),
        ...(yearFilter && { year: yearFilter }),
        ...(statusFilter && { status: statusFilter }),
      });
      const response = await api.get(`/export/${format}?${params}`, {
        responseType: "blob",
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      const ext = format === "xlsx" ? "xlsx" : format === "pdf" ? "pdf" : "csv";
      link.setAttribute("download", `DRDO_Inventory.${ext}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`${format.toUpperCase()} downloaded!`);
    } catch {
      toast.error(`${format.toUpperCase()} export failed`);
    } finally {
      setIsExporting("");
    }
  };

  const showQR = async (item) => {
    setQrItem(item);
    setQrUrl(null);
    setQrLoading(true);
    try {
      const response = await api.get(`/export/qr/${item.id}`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      setQrUrl(url);
    } catch {
      toast.error("Failed to generate QR code");
      setQrItem(null);
    } finally {
      setQrLoading(false);
    }
  };

  const downloadQR = () => {
    if (!qrUrl || !qrItem) return;
    const link = document.createElement("a");
    link.href = qrUrl;
    link.setAttribute("download", `QR_Asset_${qrItem.id}.png`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const canEdit = ["ADMIN", "OPERATOR"].includes(user?.role);
  const canDelete = user?.role === "ADMIN";
  const hasFilters = search || yearFilter || statusFilter;

  const columns = [
    { key: "itemName", label: "Item Name", sortable: true },
    { key: "nivNumber", label: "NIV Number", sortable: true },
    { key: "lpRef", label: "L/P Ref", sortable: true },
    { key: "unit", label: "Unit", sortable: false },
    { key: "quantity", label: "Qty", sortable: true },
    { key: "year", label: "Year", sortable: true },
    { key: "status", label: "Status", sortable: false },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-7xl mx-auto p-6">
        <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Inventory</h1>
            <p className="text-gray-500 text-sm mt-0.5">
              {isLoading ? "Loading..." : `${data?.total || 0} total records`}
              {hasFilters && (
                <span className="text-blue-500 ml-2">(filtered)</span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400 mr-1">Export:</span>

            {[
              {
                format: "xlsx",
                icon: FileSpreadsheet,
                label: "XLSX",
                color: "text-green-600 hover:bg-green-50 border-green-200",
              },
              {
                format: "pdf",
                icon: FileText,
                label: "PDF",
                color: "text-red-500 hover:bg-red-50 border-red-200",
              },
              {
                format: "csv",
                icon: Download,
                label: "CSV",
                color: "text-blue-600 hover:bg-blue-50 border-blue-200",
              },
            ].map(({ format, icon: Icon, label, color }) => (
              <button
                key={format}
                onClick={() => exportFile(format)}
                disabled={isExporting === format}
                className={`flex items-center gap-1.5 px-3 py-1.5 border rounded-lg text-xs font-medium transition-colors disabled:opacity-50 ${color}`}
              >
                {isExporting === format ? (
                  <span className="animate-spin">⏳</span>
                ) : (
                  <Icon size={14} />
                )}

                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <form
            onSubmit={handleSearch}
            className="flex flex-wrap gap-3 items-center"
          >
            <div className="flex-1 min-w-52 relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search item name, NIV number, L/P ref..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>

            <select
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setPage(1);
              }}
              className="text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white"
            >
              <option value="">All Years</option>
              <option value="2002">2002</option>
              <option value="2004">2004</option>
              <option value="2005">2005</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white"
            >
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>

            <button
              type="submit"
              className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
            >
              Search
            </button>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-sm text-gray-400 hover:text-red-500 flex items-center gap-1"
              >
                <X size={14} /> Clear
              </button>
            )}
          </form>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      onClick={() => col.sortable && handleSort(col.key)}
                      className={`text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap ${
                        col.sortable
                          ? "cursor-pointer hover:text-gray-700 select-none"
                          : ""
                      }`}
                    >
                      <div className="flex items-center gap-1">
                        {col.label}
                        {col.sortable && (
                          <SortIcon
                            column={col.key}
                            sortBy={sortBy}
                            sortOrder={sortOrder}
                          />
                        )}
                      </div>
                    </th>
                  ))}
                  {(canEdit || canDelete) && (
                    <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide text-left">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-50">
                {isLoading ? (
                  Array(LIMIT)
                    .fill(0)
                    .map((_, i) => <SkeletonRow key={i} />)
                ) : data?.items?.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-16 text-gray-400">
                      <p className="text-lg mb-1">No items found</p>
                      {hasFilters && (
                        <p className="text-sm">Try clearing your filters</p>
                      )}
                    </td>
                  </tr>
                ) : (
                  data?.items?.map((item) => {
                    const isEditing = editingId === item.id;
                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-gray-50 transition-colors ${
                          isEditing ? "bg-blue-50" : ""
                        }`}
                      >
                        <td className="px-4 py-3 max-w-xs">
                          {isEditing ? (
                            <input
                              value={editForm.itemName}
                              onChange={(e) =>
                                setEditForm((p) => ({
                                  ...p,
                                  itemName: e.target.value,
                                }))
                              }
                              className="w-full text-xs border border-blue-300 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-400"
                            />
                          ) : (
                            <div>
                              <p className="text-gray-800 text-xs font-medium truncate">
                                {item.itemName}
                              </p>
                              {item.isSubItem && (
                                <span className="text-xs bg-purple-100 text-purple-600 px-1.5 py-0.5 rounded mt-0.5 inline-block font-medium">
                                  sub-item
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          {isEditing ? (
                            <input
                              value={editForm.nivNumber}
                              onChange={(e) =>
                                setEditForm((p) => ({
                                  ...p,
                                  nivNumber: e.target.value,
                                }))
                              }
                              className="w-36 text-xs border border-blue-300 rounded px-2 py-1.5 focus:outline-none"
                            />
                          ) : (
                            <span className="font-mono text-xs text-gray-500">
                              {item.nivItem?.nivNumber || "—"}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          {isEditing ? (
                            <input
                              value={editForm.lpRef}
                              onChange={(e) =>
                                setEditForm((p) => ({
                                  ...p,
                                  lpRef: e.target.value,
                                }))
                              }
                              className="w-24 text-xs border border-blue-300 rounded px-2 py-1.5 focus:outline-none"
                            />
                          ) : (
                            <span className="font-mono text-xs text-gray-600 bg-gray-50 px-1.5 py-0.5 rounded">
                              {item.lpRef || "—"}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3 text-gray-500 text-xs">
                          {isEditing ? (
                            <input
                              value={editForm.unit}
                              onChange={(e) =>
                                setEditForm((p) => ({
                                  ...p,
                                  unit: e.target.value,
                                }))
                              }
                              className="w-16 text-xs border border-blue-300 rounded px-2 py-1.5 focus:outline-none"
                            />
                          ) : (
                            item.unit || "—"
                          )}
                        </td>

                        <td className="px-4 py-3 font-medium text-gray-700 text-xs">
                          {isEditing ? (
                            <input
                              type="number"
                              value={editForm.quantity}
                              onChange={(e) =>
                                setEditForm((p) => ({
                                  ...p,
                                  quantity: e.target.value,
                                }))
                              }
                              className="w-16 text-xs border border-blue-300 rounded px-2 py-1.5 focus:outline-none"
                            />
                          ) : (
                            item.quantity ?? "—"
                          )}
                        </td>

                        <td className="px-4 py-3">
                          {isEditing ? (
                            <input
                              type="number"
                              value={editForm.year}
                              onChange={(e) =>
                                setEditForm((p) => ({
                                  ...p,
                                  year: e.target.value,
                                }))
                              }
                              className="w-20 text-xs border border-blue-300 rounded px-2 py-1.5 focus:outline-none"
                            />
                          ) : (
                            <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded text-xs">
                              {item.year || "—"}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          {isEditing ? (
                            <select
                              value={editForm.status}
                              onChange={(e) =>
                                setEditForm((p) => ({
                                  ...p,
                                  status: e.target.value,
                                }))
                              }
                              className="text-xs border border-blue-300 rounded px-2 py-1.5 focus:outline-none"
                            >
                              <option value="active">Active</option>
                              <option value="inactive">Inactive</option>
                            </select>
                          ) : (
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                item.status === "active"
                                  ? "bg-green-100 text-green-700"
                                  : "bg-red-100 text-red-700"
                              }`}
                            >
                              {item.status}
                            </span>
                          )}
                        </td>

                        {(canEdit || canDelete) && (
                          <td className="px-4 py-3">
                            {isEditing ? (
                              <div className="flex gap-1">
                                <button
                                  onClick={() => saveEdit(item.id)}
                                  disabled={isSaving}
                                  className="p-1.5 bg-green-500 text-white rounded hover:bg-green-600 disabled:opacity-50"
                                >
                                  <Check size={12} />
                                </button>
                                <button
                                  onClick={() => setEditingId(null)}
                                  className="p-1.5 bg-gray-200 text-gray-600 rounded hover:bg-gray-300"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ) : (
                              <div className="flex gap-1">
                                {canEdit && (
                                  <button
                                    onClick={() => startEdit(item)}
                                    className="p-1.5 text-blue-500 hover:bg-blue-50 rounded transition-colors"
                                    title="Edit item"
                                  >
                                    <Edit2 size={13} />
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    onClick={() => setDeletingId(item.id)}
                                    className="p-1.5 text-red-400 hover:bg-red-50 rounded transition-colors"
                                    title="Delete item"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                                <button
                                  onClick={() => showQR(item)}
                                  className="p-1.5 text-gray-400 hover:bg-gray-50 rounded transition-colors"
                                  title="Generate QR code"
                                >
                                  <QrCode size={13} />
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {data && data.totalPages > 1 && (
            <div className="border-t border-gray-100 px-4 py-3 flex items-center justify-between">
              <p className="text-xs text-gray-500">
                Showing {(page - 1) * LIMIT + 1}–
                {Math.min(page * LIMIT, data.total)} of {data.total}
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={16} />
                </button>
                {Array.from({ length: data.totalPages }, (_, i) => i + 1).map(
                  (p) => (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      className={`w-8 h-8 text-xs rounded font-medium ${
                        p === page
                          ? "bg-blue-600 text-white"
                          : "text-gray-600 hover:bg-gray-100"
                      }`}
                    >
                      {p}
                    </button>
                  )
                )}
                <button
                  onClick={() =>
                    setPage((p) => Math.min(data.totalPages, p + 1))
                  }
                  disabled={page === data.totalPages}
                  className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>

        {deletingId && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="text-red-500" size={20} />
              </div>
              <h3 className="font-semibold text-gray-900 text-center mb-2">
                Delete Item?
              </h3>
              <p className="text-gray-500 text-sm text-center mb-5">
                This action cannot be undone. The item and its audit log entries
                will be permanently removed.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeletingId(null)}
                  className="flex-1 border border-gray-300 text-gray-700 py-2.5 rounded-xl text-sm hover:bg-gray-50 font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDelete}
                  disabled={isDeleting}
                  className="flex-1 bg-red-500 text-white py-2.5 rounded-xl text-sm hover:bg-red-600 font-medium disabled:opacity-50"
                >
                  {isDeleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        )}

        {qrItem && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl p-6 max-w-xs w-full shadow-2xl text-center">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-800 text-sm">
                  Asset QR Code
                </h3>
                <button
                  onClick={() => {
                    setQrItem(null);
                    setQrUrl(null);
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X size={18} />
                </button>
              </div>

              <p className="text-xs text-gray-500 mb-1 truncate">
                {qrItem.itemName}
              </p>
              <p className="text-xs font-mono text-blue-600 mb-4">
                {qrItem.nivItem?.nivNumber || "No NIV"}
              </p>

              <div className="flex items-center justify-center bg-gray-50 rounded-xl p-4 mb-4 min-h-[180px]">
                {qrLoading ? (
                  <div className="text-gray-400 text-sm">Generating...</div>
                ) : qrUrl ? (
                  <img
                    src={qrUrl}
                    alt="QR Code"
                    className="w-40 h-40 object-contain"
                  />
                ) : null}
              </div>

              <p className="text-xs text-gray-400 mb-4">
                Encodes: ID, NIV, L/P ref, item name, quantity, year, status
              </p>

              <button
                onClick={downloadQR}
                disabled={!qrUrl}
                className="w-full bg-blue-600 text-white py-2.5 rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Download size={15} />
                Download QR Code
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default InventoryPage;
