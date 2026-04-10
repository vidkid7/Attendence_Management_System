import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchClasses, fetchSections } from '../../store/slices/schoolSlice';
import { schoolApi } from '../../services/api';
import toast from 'react-hot-toast';
import { Plus, School } from 'lucide-react';

export function ClassesPage() {
  const dispatch = useAppDispatch();
  const { classes, sections } = useAppSelector((state) => state.school);
  const { user } = useAppSelector((state) => state.auth);
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [showCreateClass, setShowCreateClass] = useState(false);
  const [className, setClassName] = useState('');

  useEffect(() => {
    if (user?.school_id) dispatch(fetchClasses(user.school_id));
  }, [dispatch, user]);

  useEffect(() => {
    if (selectedClass) dispatch(fetchSections(selectedClass));
  }, [dispatch, selectedClass]);

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.school_id) return;
    try {
      await schoolApi.createClass(user.school_id, { name: className });
      toast.success('Class created');
      setShowCreateClass(false);
      setClassName('');
      dispatch(fetchClasses(user.school_id));
    } catch { toast.error('Failed to create class'); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Classes & Sections</h1>
        <button onClick={() => setShowCreateClass(true)} className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg">
          <Plus className="w-4 h-4" /> Add Class
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border">
          <div className="p-4 border-b"><h3 className="font-semibold">Classes</h3></div>
          <div className="divide-y">
            {classes.map((cls: any) => (
              <button key={cls.id} onClick={() => setSelectedClass(cls.id)}
                className={`w-full text-left px-4 py-3 hover:bg-gray-50 ${selectedClass === cls.id ? 'bg-primary-50' : ''}`}>
                <p className="font-medium">{cls.name}</p>
                {cls.level && <p className="text-sm text-gray-500">Level {cls.level}</p>}
              </button>
            ))}
            {classes.length === 0 && (
              <div className="p-8 text-center text-gray-400">
                <School className="w-8 h-8 mx-auto mb-2" />
                <p>No classes yet</p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border">
          <div className="p-4 border-b"><h3 className="font-semibold">Sections</h3></div>
          <div className="divide-y">
            {sections.map((sec: any) => (
              <div key={sec.id} className="px-4 py-3">
                <p className="font-medium">{sec.name}</p>
              </div>
            ))}
            {sections.length === 0 && (
              <div className="p-8 text-center text-gray-400">
                {selectedClass ? 'No sections in this class' : 'Select a class to view sections'}
              </div>
            )}
          </div>
        </div>
      </div>

      {showCreateClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl p-6 w-full max-w-sm">
            <h3 className="text-lg font-semibold mb-4">Create Class</h3>
            <form onSubmit={handleCreateClass} className="space-y-3">
              <input placeholder="Class Name" value={className} onChange={(e) => setClassName(e.target.value)} className="w-full px-3 py-2 border rounded-lg" required />
              <div className="flex gap-3">
                <button type="button" onClick={() => setShowCreateClass(false)} className="flex-1 py-2 border rounded-lg">Cancel</button>
                <button type="submit" className="flex-1 py-2 bg-primary-600 text-white rounded-lg">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
