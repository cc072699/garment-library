import React from 'react';
import { Route, Routes } from 'react-router-dom';

import { LibraryLayout } from './pages/library/LibraryLayout';
import LibraryPage from './pages/library';
import NotFound from './pages/NotFound/NotFound';

const StyleDetail = React.lazy(() => import('./pages/library/StyleDetail'));
const ImageSearch = React.lazy(() => import('./pages/library/ImageSearch'));
const ManagementPage = React.lazy(() => import('./pages/library/ManagementPage'));
const StoragePage = React.lazy(() => import('./pages/library/StoragePage'));

const RoutesComponent = () => {
  return (
    <Routes>
      <Route element={<LibraryLayout />}>
        <Route index element={<LibraryPage />} />
        <Route path="styles/:id" element={<StyleDetail />} />
        <Route path="image-search" element={<ImageSearch />} />
        <Route path="management" element={<ManagementPage />} />
        <Route path="storage" element={<StoragePage />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

export default RoutesComponent;
