import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { analyticsApi } from '../../services/api';

interface AnalyticsState {
  dashboard: any;
  studentStats: any;
  trends: any[];
  lowAttendance: any[];
  loading: boolean;
  error: string | null;
}

const initialState: AnalyticsState = {
  dashboard: null,
  studentStats: null,
  trends: [],
  lowAttendance: [],
  loading: false,
  error: null,
};

export const fetchDashboard = createAsyncThunk(
  'analytics/fetchDashboard',
  async (_, { rejectWithValue }) => {
    try {
      const response = await analyticsApi.getDashboard();
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.error || 'Failed to fetch dashboard');
    }
  },
);

export const fetchTrends = createAsyncThunk(
  'analytics/fetchTrends',
  async (params: Record<string, string>, { rejectWithValue }) => {
    try {
      const response = await analyticsApi.getTrends(params);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.error || 'Failed to fetch trends');
    }
  },
);

export const fetchLowAttendance = createAsyncThunk(
  'analytics/fetchLowAttendance',
  async (params: Record<string, string>, { rejectWithValue }) => {
    try {
      const response = await analyticsApi.getLowAttendance(params);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.error || 'Failed to fetch alerts');
    }
  },
);

const analyticsSlice = createSlice({
  name: 'analytics',
  initialState,
  reducers: {
    updateDashboardRealtime: (state, action) => {
      if (state.dashboard) {
        Object.assign(state.dashboard, action.payload);
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchDashboard.pending, (state) => { state.loading = true; })
      .addCase(fetchDashboard.fulfilled, (state, action) => {
        state.loading = false;
        state.dashboard = action.payload;
      })
      .addCase(fetchDashboard.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchTrends.fulfilled, (state, action) => {
        state.trends = action.payload;
      })
      .addCase(fetchLowAttendance.fulfilled, (state, action) => {
        state.lowAttendance = action.payload;
      });
  },
});

export const { updateDashboardRealtime } = analyticsSlice.actions;
export default analyticsSlice.reducer;
