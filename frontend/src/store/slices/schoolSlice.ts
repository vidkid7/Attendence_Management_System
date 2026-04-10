import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { schoolApi } from '../../services/api';

interface SchoolState {
  schools: any[];
  classes: any[];
  sections: any[];
  subjects: any[];
  loading: boolean;
}

const initialState: SchoolState = {
  schools: [],
  classes: [],
  sections: [],
  subjects: [],
  loading: false,
};

export const fetchSchools = createAsyncThunk('school/fetchSchools', async (tenantId?: string) => {
  const response = await schoolApi.getSchools(tenantId);
  return response.data;
});

export const fetchClasses = createAsyncThunk('school/fetchClasses', async (schoolId: string) => {
  const response = await schoolApi.getClasses(schoolId);
  return response.data;
});

export const fetchSections = createAsyncThunk('school/fetchSections', async (classId: string) => {
  const response = await schoolApi.getSections(classId);
  return response.data;
});

const schoolSlice = createSlice({
  name: 'school',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchSchools.fulfilled, (state, action) => {
        state.schools = action.payload;
        state.loading = false;
      })
      .addCase(fetchClasses.fulfilled, (state, action) => {
        state.classes = action.payload;
      })
      .addCase(fetchSections.fulfilled, (state, action) => {
        state.sections = action.payload;
      });
  },
});

export default schoolSlice.reducer;
