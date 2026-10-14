import React, { useState } from 'react';
import { Card, CardHeader, CardContent, Table, TableRow, TableHead, TableBody,
    TableCell, Tab, Tabs, TextField, IconButton, Button, CircularProgress } from '@material-ui/core';
import { makeStyles, withStyles } from '@material-ui/core/styles';
import { Alert } from '@material-ui/lab';
import { format, isValid } from 'date-fns';
import DateFnsUtils from '@date-io/date-fns';
import { MuiPickersUtilsProvider, KeyboardTimePicker } from '@material-ui/pickers';
import DeleteIcon from '@material-ui/icons/Delete';
import AddIcon from '@material-ui/icons/Add';
import { useZoneSchedule } from './hooks/useZoneSchedule';
import type { Weekday } from './api/types';

const useStyles = makeStyles({
    card: { marginTop: 10 },
    cardHeader: { paddingBottom: 0 },
    message: { marginBottom: 12 },
    headerAction: { alignSelf: 'center', marginTop: 0, marginRight: 0 },
    progressSlot: {
        width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center',
    },
    refreshIndicator: {
        display: 'flex', opacity: 0,
        // Fast background refreshes finish before the spinner becomes visible.
        animation: '$showProgress 0s linear 200ms forwards',
    },
    '@keyframes showProgress': { to: { opacity: 1 } },
});
const DayTab = withStyles({ root: { minWidth: 40 } })(Tab);
const weekdays: { label: string; value: Weekday }[] = [
    { label: 'Mo', value: 0 }, { label: 'Tu', value: 1 }, { label: 'We', value: 2 },
    { label: 'Th', value: 3 }, { label: 'Fr', value: 4 }, { label: 'Sa', value: 5 },
    { label: 'Su', value: 6 },
];

interface Props {
    zoneId: number;
    name: string;
    onChanged?: () => void;
    refreshVersion?: number;
}

export default function HeatingSchedule({ zoneId, name, onChanged, refreshVersion }: Props) {
    const classes = useStyles();
    const [day, setDay] = useState<Weekday>(0);
    const [newTime, setNewTime] = useState<Date | null>(new Date());
    const [newTemp, setNewTemp] = useState('');
    const [fieldError, setFieldError] = useState<string | null>(null);
    const { entries, isLoading, isRefreshing, isSaving, loadError, saveError,
        addEntry, deleteEntry, refresh } = useZoneSchedule(zoneId, { onChanged, refreshVersion });

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        setFieldError(null);
        if (!newTime || !isValid(newTime)) {
            setFieldError('Enter a valid time.');
            return;
        }
        const temp = Number(newTemp);
        if (newTemp.trim() === '' || !Number.isFinite(temp) || temp < 0 || temp >= 35) {
            setFieldError('Enter a temperature from 0°C up to, but below, 35°C.');
            return;
        }
        const result = await addEntry({ day, time: format(newTime, 'HH:mm'), temp });
        if (result.status === 'saved') {
            setNewTemp('');
            setNewTime(null);
        }
    }

    return (
        <MuiPickersUtilsProvider utils={DateFnsUtils}>
            <Card className={classes.card} aria-busy={isLoading || isRefreshing || isSaving}>
                <CardHeader className={classes.cardHeader} title={name}
                    classes={{ action: classes.headerAction }}
                    action={<span className={classes.progressSlot}>
                        {(isLoading || isRefreshing || isSaving) &&
                            <span className={isRefreshing && !isSaving ? classes.refreshIndicator : undefined}>
                                <CircularProgress size={20} thickness={4}
                                    aria-label={`${isSaving ? 'Saving' : isLoading ? 'Loading' : 'Refreshing'} ${name} schedule`} />
                            </span>}
                    </span>} />
                <CardContent>
                    {loadError && <Alert className={classes.message} severity="warning" action={
                        <Button onClick={() => { void refresh(); }} disabled={isSaving || isRefreshing}>Retry</Button>
                    }>{loadError.message}</Alert>}
                    {saveError && <Alert className={classes.message} severity="error">
                        Couldn't save schedule. {saveError.message}
                    </Alert>}
                    {fieldError && <Alert className={classes.message} severity="error">{fieldError}</Alert>}
                    <form onSubmit={handleSubmit} aria-label={`${name} schedule entry`}>
                        <Tabs variant="scrollable" scrollButtons="auto" value={day}
                            aria-label={`${name} weekdays`} indicatorColor="primary" textColor="primary"
                            onChange={(_, value: Weekday) => setDay(value)}>
                            {weekdays.map(weekday => <DayTab key={weekday.value} label={weekday.label}
                                value={weekday.value} disabled={isSaving} />)}
                        </Tabs>
                        <Table aria-label={`${name} schedule`}>
                            <TableHead>
                                <TableRow>
                                    <TableCell>Time</TableCell>
                                    <TableCell>Target</TableCell>
                                    <TableCell />
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {entries.filter(entry => entry.day === day).map(entry => (
                                    <TableRow key={entry.time}>
                                        <TableCell>{entry.time}</TableCell>
                                        <TableCell>{entry.temp}&deg;C</TableCell>
                                        <TableCell padding="none">
                                            <IconButton aria-label={`Delete ${entry.time} entry`}
                                                disabled={isSaving || isLoading}
                                                onClick={() => { void deleteEntry(entry); }}>
                                                <DeleteIcon />
                                            </IconButton>
                                        </TableCell>
                                    </TableRow>
                                ))}
                                <TableRow>
                                    <TableCell>
                                        <KeyboardTimePicker id={`schedule-time-${zoneId}`} label="Time"
                                            value={newTime} onChange={setNewTime} disabled={isSaving}
                                            KeyboardButtonProps={{ 'aria-label': 'Choose time' }} />
                                    </TableCell>
                                    <TableCell>
                                        <TextField id={`schedule-temperature-${zoneId}`} label="Temperature (°C)"
                                            type="number" value={newTemp} disabled={isSaving} required
                                            onChange={event => setNewTemp(event.target.value)}
                                            inputProps={{ min: 0, step: 'any' }}
                                            InputLabelProps={{ shrink: true }} />
                                    </TableCell>
                                    <TableCell padding="none">
                                        <IconButton type="submit" aria-label="Add schedule entry" color="primary"
                                            disabled={isSaving || isLoading}>
                                            <AddIcon />
                                        </IconButton>
                                    </TableCell>
                                </TableRow>
                            </TableBody>
                        </Table>
                    </form>
                </CardContent>
            </Card>
        </MuiPickersUtilsProvider>
    );
}
