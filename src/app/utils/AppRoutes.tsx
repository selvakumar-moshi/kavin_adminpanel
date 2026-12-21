import { createBrowserRouter, Navigate } from 'react-router-dom';
import Dashboard from '../../pages/Dashboard/Dashboard';
import Login from '../../pages/Login/Login';
import LayoutContainter from '../layouts/LayoutContainter';
import Users from '../../pages/Users/Users';
import UserDetail from '../../pages/UserDetail/UserDetail';
import Material from '../../pages/StudyMaterial/Material';
import CoursePage from '../../pages/Course/CoursePage';
import CourseDetail from '../../pages/Course/CourseDetail';
import Quiz from '../../pages/Quiz/Quiz';
import QuestionDetail from '../../pages/Quiz/QuestionDetail';
import NotificationPage from '../../pages/Notification/NotificationPage';
import ModulePage from '../../pages/Module/Module';
import AppSettings from '../../pages/AppSettings/AppSettings';
import DataStructure from '../../pages/DataStructure/DataStructure';
import BookStallPage from '../../pages/BookStall/BookStallPage';

const ProtectedLayout = () => {
  return <LayoutContainter />;
};

const router = createBrowserRouter([
  {
    path: "/login",
    element: <Login />,
  },
  {
    element: <ProtectedLayout />,
    children: [
      {
        path: "/",
        element: <Navigate to="/dashboard" replace />,
      },
      {
        path: "/dashboard",
        element: <Dashboard />,
      },
      {
        path: "/users",
        element: <Users />,
      },
      {
        path: "/user/:id",
        element: <UserDetail />,
      },
      {
        path: "/studymaterial",
        element: <Material />,
      },
      {
        path: "/course",
        element: <CoursePage />,
      },
      {
        path: "/course/:id",
        element: <CourseDetail />,
      },
      // {
      //   path: "/financial",
      //   element: <FinancialYear />,
      // },
      {
        path: "/quiz",
        element: <Quiz />,
      },
      {
        path: "/quiz/create",
        element: <QuestionDetail />,
      },
      {
        path: "/quiz/:id",
        element: <QuestionDetail />,
      },
      {
        path: "/schoolbook",
        element: <DataStructure />,
      },
      {
        path: "/bookstall",
        element: <BookStallPage />,
      },
      {
        path: "/notification",
        element: <NotificationPage />,
      },
      {
        path: "/module",
        element: <ModulePage />,
      },
      {
        path: "/settings",
        element: <AppSettings />,
      },
    ],
  },
]);

export default router;