import React from 'react';
import { Route, Routes } from 'react-router-dom';

import { LibraryLayout } from './pages/library/LibraryLayout';
import LibraryPage from './pages/library';
import StyleDetail from './pages/library/StyleDetail';
import ImageSearch from './pages/library/ImageSearch';
import ManagementPage from './pages/library/ManagementPage';
import StoragePage from './pages/library/StoragePage';
import NotFound from './pages/NotFound/NotFound';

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
