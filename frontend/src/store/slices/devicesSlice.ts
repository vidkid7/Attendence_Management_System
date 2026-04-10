import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { devicesApi } from '../../services/api';

interface DevicesState {
  devices: any[];
  loading: boolean;
}

const initialState: DevicesState = { devices: [], loading: false };

export const fetchDevices = createAsyncThunk('devices/fetch', async (schoolId: string) => {
  const response = await devicesApi.list(schoolId);
  return response.data;
});

const devicesSlice = createSlice({
  name: 'devices',
  initialState,
  reducers: {
    updateDeviceStatus: (state, action) => {
      const device = state.devices.find(d => d.id === action.payload.deviceId);
      if (device) device.status = action.payload.status;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchDevices.pending, (state) => { state.loading = true; })
      .addCase(fetchDevices.fulfilled, (state, action) => {
        state.loading = false;
        state.devices = action.payload;
      });
  },
});

export const { updateDeviceStatus } = devicesSlice.actions;
export default devicesSlice.reducer;
