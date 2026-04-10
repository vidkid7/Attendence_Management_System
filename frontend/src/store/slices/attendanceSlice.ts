import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { attendanceApi } from '../../services/api';

interface AttendanceRecord {
  id: string;
  user_id: string;
  session_id: string;
  status: string;
  timestamp: string;
  method: string;
  full_name?: string;
}

interface AttendanceState {
  records: AttendanceRecord[];
  total: number;
  loading: boolean;
  error: string | null;
}

const initialState: AttendanceState = {
  records: [],
  total: 0,
  loading: false,
  error: null,
};

export const fetchAttendance = createAsyncThunk(
  'attendance/fetch',
  async (filters: Record<string, any>, { rejectWithValue }) => {
    try {
      const response = await attendanceApi.getHistory(filters);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.error || 'Failed to fetch attendance');
    }
  },
);

export const createManualRecord = createAsyncThunk(
  'attendance/createManual',
  async (data: { userId: string; sessionId: string; status: string; reason: string }, { rejectWithValue }) => {
    try {
      const response = await attendanceApi.createManual(data);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.error || 'Failed to create record');
    }
  },
);

const attendanceSlice = createSlice({
  name: 'attendance',
  initialState,
  reducers: {
    addRealtimeRecord: (state, action) => {
      state.records.unshift(action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAttendance.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAttendance.fulfilled, (state, action) => {
        state.loading = false;
        state.records = action.payload.data;
        state.total = action.payload.total;
      })
      .addCase(fetchAttendance.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(createManualRecord.fulfilled, (state, action) => {
        state.records.unshift(action.payload);
      });
  },
});

export const { addRealtimeRecord } = attendanceSlice.actions;
export default attendanceSlice.reducer;
