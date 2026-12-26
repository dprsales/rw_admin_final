import { Suspense } from "react";
import { RouterProvider } from "react-router-dom";
import "./App.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import router from "./Routes";
import { theme } from "./Theme";
import { tokens } from "./Theme/tokens";
import { Box, CircularProgress, CssBaseline, ThemeProvider } from "@mui/material";
import { ToastContainer } from "react-toastify";
import { isServerAway } from "./api/serverAway";
import 'react-toastify/dist/ReactToastify.css';

function App() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        // http.ts already waited and tried again while the server was away.
        retry: (count, error) => !isServerAway(error) && count < 3,
      },
    },
  });

  return (
    <Box className="App">
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <QueryClientProvider client={queryClient}>
          <Suspense fallback={<Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', bgcolor: tokens.paper }}><CircularProgress sx={{ color: tokens.gold }} /></Box>}>
            <RouterProvider router={router} />
          </Suspense>
        </QueryClientProvider>
        <ToastContainer position="top-right" autoClose={5000} hideProgressBar={false} newestOnTop={false} closeOnClick rtl={false} pauseOnFocusLoss draggable pauseOnHover />
      </ThemeProvider>
    </Box>
  );
}

export default App;