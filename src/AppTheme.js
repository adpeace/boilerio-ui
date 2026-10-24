import React, { useMemo } from 'react';
import CssBaseline from '@material-ui/core/CssBaseline';
import useMediaQuery from '@material-ui/core/useMediaQuery';
import { createTheme, ThemeProvider } from '@material-ui/core/styles';

export default function AppTheme({children}) {
    const dark = useMediaQuery('(prefers-color-scheme: dark)', {noSsr: true});
    const theme = useMemo(() => createTheme({
        palette: dark ? {
            type: 'dark',
            primary: {main: '#abb7ff', contrastText: '#141d51'},
            background: {default: '#181818', paper: '#252525'},
            text: {primary: '#f1f1f1', secondary: '#b7b7b7'},
        } : {type: 'light'},
    }), [dark]);

    return (
        <ThemeProvider theme={theme}>
            <CssBaseline />
            {children}
        </ThemeProvider>
    );
}
