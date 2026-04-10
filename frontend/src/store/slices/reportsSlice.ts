import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { reportsApi } from '../../services/api';

interface ReportsState {
  jobs: any[];
  total: number;
  loading: boolean;
}

const initialState: ReportsState = { jobs: [], total: 0, loading: false };

export const fetchReports = createAsyncThunk('reports/fetch', async (filters: Record<string, any>) => {
  const response = await reportsApi.list(filters);
  return response.data;
});

export const requestReport = createAsyncThunk('reports/request', async (data: any) => {
  const response = await reportsApi.create(data);
  return response.data;
});

const reportsSlice = createSlice({
  name: 'reports',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchReports.fulfilled, (state, action) => {
        state.jobs = action.payload.data;
        state.total = action.payload.total;
        state.loading = false;
      })
      .addCase(requestReport.fulfilled, (state, action) => {
        state.jobs.unshift(action.payload);
      });
  },
});

export default reportsSlice.reducer;
