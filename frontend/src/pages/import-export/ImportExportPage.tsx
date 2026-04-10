import { useState } from 'react';
import { importExportApi } from '../../services/api';
import toast from 'react-hot-toast';
import { Upload, Download, FileSpreadsheet } from 'lucide-react';

export function ImportExportPage() {
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<any>(null);

  const handleImport = async (type: 'students' | 'staff', file: File) => {
    setImporting(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      let res;
      if (type === 'students') res = await importExportApi.importStudents(formData);
      else res = await importExportApi.importStaff(formData);
      setImportResult(res.data);
      toast.success(`Import complete: ${res.data.imported} imported, ${res.data.errors?.length || 0} errors`);
    } catch { toast.error('Import failed'); }
    setImporting(false);
  };

  const handleExport = async (type: 'students' | 'attendance') => {
    try {
      let res;
      if (type === 'students') res = await importExportApi.exportStudents({});
      else res = await importExportApi.exportAttendance({});
      const blob = new Blob([res.data], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${type}_export_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch { toast.error('Export failed'); }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Import / Export</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl p-6 shadow-sm border space-y-4">
          <h3 className="text-lg font-semibold flex items-center gap-2"><Upload className="w-5 h-5 text-primary-600" /> Import Data</h3>

          <div className="space-y-3">
            <label className="block">
              <span className="text-sm font-medium">Import Students (CSV)</span>
              <input type="file" accept=".csv" onChange={(e) => e.target.files?.[0] && handleImport('students', e.target.files[0])}
                className="mt-1 block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100" disabled={importing} />
            </label>
            <label className="block">
              <span className="text-sm font-medium">Import Staff (CSV)</span>
              <input type="file" accept=".csv" onChange={(e) => e.target.files?.[0] && handleImport('staff', e.target.files[0])}
                className="mt-1 block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100" disabled={importing} />
            </label>
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm border space-y-4">
          <h3 className="text-lg font-semibold flex items-center gap-2"><Download className="w-5 h-5 text-primary-600" /> Export Data</h3>
          <div className="space-y-3">
            <button onClick={() => handleExport('students')} className="w-full flex items-center gap-3 px-4 py-3 border rounded-lg hover:bg-gray-50">
              <FileSpreadsheet className="w-5 h-5 text-green-600" />
              <div className="text-left"><p className="font-medium">Export Students</p><p className="text-sm text-gray-500">Download as CSV</p></div>
            </button>
            <button onClick={() => handleExport('attendance')} className="w-full flex items-center gap-3 px-4 py-3 border rounded-lg hover:bg-gray-50">
              <FileSpreadsheet className="w-5 h-5 text-blue-600" />
              <div className="text-left"><p className="font-medium">Export Attendance</p><p className="text-sm text-gray-500">Download as CSV</p></div>
            </button>
          </div>
        </div>
      </div>

      {importResult && (
        <div className="bg-white rounded-xl p-6 shadow-sm border">
          <h3 className="font-semibold mb-3">Last Import Result</h3>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="p-3 bg-green-50 rounded-lg"><p className="text-2xl font-bold text-green-700">{importResult.imported}</p><p className="text-sm text-green-600">Imported</p></div>
            <div className="p-3 bg-yellow-50 rounded-lg"><p className="text-2xl font-bold text-yellow-700">{importResult.duplicates || 0}</p><p className="text-sm text-yellow-600">Duplicates</p></div>
            <div className="p-3 bg-red-50 rounded-lg"><p className="text-2xl font-bold text-red-700">{importResult.errors?.length || 0}</p><p className="text-sm text-red-600">Errors</p></div>
          </div>
          {importResult.errors?.length > 0 && (
            <div className="mt-4 max-h-40 overflow-y-auto">
              {importResult.errors.map((err: any, i: number) => (
                <p key={i} className="text-sm text-red-600">Row {err.row}: {err.message}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
