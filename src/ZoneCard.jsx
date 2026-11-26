import React, { useEffect, useState } from 'react';
import Divider from '@material-ui/core/Divider';
import Typography from '@material-ui/core/Typography';
import { makeStyles, useTheme } from '@material-ui/core/styles';
import { Card, CardHeader, CardContent, Tooltip, Collapse,
         CardActions, TextField, Button } from '@material-ui/core';
import { Alert } from '@material-ui/lab';

import axios from 'axios';
import { formatOverrideEnd } from './overrideTime';

import './App.css';
const axios_inst = axios.create({
        headers: {"X-Requested-With": "axios"}
    });

const useBoilerStyles = makeStyles(theme => ({
    mutedFlame: {filter: theme.palette.type === 'dark' ? 'brightness(1.35)' : 'none'},
}));

function BoilerDisplay(props) {
    const theme = useTheme();
    const classes = useBoilerStyles();
    const image = props.mode === "On" ? (theme.palette.type === 'dark' ? 'colourflame.svg' : 'blackflame.png') :
                  props.mode === "PWM" ? "greyflame.png" :
                  "noflame.png";
    const alt = props.mode === "On" ? "Heating on" :
                props.mode === "PWM" ? "Maintaining temperature" :
                "Heating off";
    return (
        <div className={props.className}>
            <Tooltip title={alt}>
                <img src={image} alt={alt} height="60"
                    className={props.mode === 'On' ? undefined : classes.mutedFlame}/>
            </Tooltip>
        </div>
    );
}

const useTemperatureStyles = makeStyles(theme => ({
    temperatureDisplay: {
        display: 'inline-block',
        width: 160,
        color: props => props.displaytype === 'target' ? theme.palette.text.secondary : theme.palette.text.primary,
    },
}));

function TemperatureDisplay(props) {
    const classes = useTemperatureStyles(props);

    if (props.temp === null)
        return (<div className={classes.temperatureDisplay}>
            <Typography variant="h4">
                ?
            </Typography>
            <Typography>
                { props.reachin }
            </Typography>
        </div>)

    return (
        <div className={classes.temperatureDisplay}>
            <Typography variant="h4">
                { props.temp }&deg;C
            </Typography>
            <Typography>
                { props.reachin }
            </Typography>
        </div>
    );
}

const useOverrideStyles = makeStyles(theme => ({
    fields: {
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr)',
        gap: theme.spacing(1),
        marginTop: theme.spacing(1),
        [theme.breakpoints.up('sm')]: {
            gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.5fr)',
        },
    },
    duration: {
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) minmax(6rem, 1fr)',
        gap: theme.spacing(1),
        minWidth: 0,
    },
    field: {minWidth: 0},
    actions: {
        display: 'flex',
        justifyContent: 'flex-end',
        marginTop: theme.spacing(2),
    },
    setButton: {minHeight: 44, minWidth: 72},
    error: {marginTop: theme.spacing(1)},
}));

function ConfigureOverride({zoneId, submitOverride}) {
    const classes = useOverrideStyles();
    const [duration, setDuration] = useState('');
    const [unit, setUnit] = useState('hours');
    const [temp, setTemp] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const submit = async (event) => {
        event.preventDefault();
        if (saving) return;
        setError('');
        if (temp.trim() === '' || !Number.isFinite(Number(temp))) {
            setError('Enter a valid target temperature.');
            return;
        }
        if (!Number.isSafeInteger(Number(duration)) || Number(duration) <= 0) {
            setError('Enter a positive whole number of hours or days.');
            return;
        }
        setSaving(true);
        try {
            await submitOverride(temp, String(Number(duration)), unit);
        } catch (error) {
            setError("Couldn't set override. Please try again.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <CardContent>
            <Typography>Configure override</Typography>
            <form onSubmit={submit} noValidate>
                <div className={classes.fields}>
                    <TextField
                        id={`override-temperature-${zoneId}`}
                        className={classes.field}
                        required fullWidth name="temperature"
                        type="number"
                        inputProps={{step: 'any'}}
                        value={temp} disabled={saving}
                        variant="filled" onChange={event => setTemp(event.target.value)}
                        label="Target (&deg;C)"
                    />
                    <div className={classes.duration}>
                        <TextField
                            id={`override-duration-${zoneId}`}
                            className={classes.field}
                            required fullWidth name="duration"
                            type="number" inputProps={{min: 1, step: 1}}
                            value={duration} disabled={saving}
                            variant="filled" onChange={event => setDuration(event.target.value)}
                            label="For"
                        />
                        <TextField
                            id={`override-unit-${zoneId}`}
                            className={classes.field}
                            select fullWidth name="unit" label="Unit"
                            variant="filled" value={unit} disabled={saving}
                            SelectProps={{native: true}}
                            onChange={event => setUnit(event.target.value)}
                        >
                            <option value="hours">Hours</option>
                            <option value="days">Days</option>
                        </TextField>
                    </div>
                </div>
                {error && <Alert className={classes.error} severity="error">{error}</Alert>}
                <div className={classes.actions}>
                    <Button type="submit" disabled={saving} className={classes.setButton}
                        color="primary" size="medium" variant="contained">
                        {saving ? 'Saving…' : 'Set'}
                    </Button>
                </div>
            </form>
        </CardContent>
    );
}

function OverrideEndTime({until, timezone}) {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        let timer;
        const update = () => {
            const current = new Date();
            setNow(current);
            clearTimeout(timer);
            // Recheck at each minute boundary, independent of browser-local midnight.
            timer = setTimeout(update, 60000 - current.getTime() % 60000 + 10);
        };
        update();
        // Recheck after sleep or a background tab, where timers may be delayed.
        window.addEventListener('focus', update);
        document.addEventListener('visibilitychange', update);
        return () => {
            clearTimeout(timer);
            window.removeEventListener('focus', update);
            document.removeEventListener('visibilitychange', update);
        };
    }, []);
    return <time dateTime={until}>{formatOverrideEnd(until, timezone, now)}</time>;
}

/**
 * Card for a heating zone.
 *
 * Expected properties:
 * - zoneId (int) ID of the zone
 * - name (string): Name of the zone
 * - timeToTarget (int, optional): Time until target is reach (in seconds)
 * - temp (float): Current temperature
 * - targetOverride (object, optional): Active override's temperature and end timestamp
 * - reload: () => (): called when server data changes
 */
export default function ZoneCard(props) {
    const classes = makeStyles(theme => ({
        card: {
            marginTop: 10,
        },
        cardHeader: {
            paddingBottom: 0,
        },
        boilerDisplay: {
            flexGrow: 1,
            textAlign: "right"
        },
        container: {
            display: "flex",
        },
        alertbox: {
            marginBottom: 10,
        }
    }))();

    /* Card expansion to show override */
    const [expanded, setExpanded] = useState(false);
    const handleExpandClick = () => {
        setExpanded(!expanded);
    };

    const clearOverride = async() => {
        try {
            await axios_inst.delete(
                'api/zones/' + props.zoneId + '/override');
            props.reload();
        } catch (error) {
        }
    };

    const submitOverride = async (temp, duration, unit) => {
        const formData = new FormData();
        formData.set('temp', temp);
        formData.set(unit, duration);
        await axios_inst.post(
            'api/zones/' + props.zoneId + '/override',
            formData);
        props.reload();
        setExpanded(false);
    };

    const reachin_text = props.timeToTarget ? "in " + Math.round(props.timeToTarget / 60) + " mins" : "target";

    return (
        <div>
            <Card className={classes.card}>
                <CardHeader className={ classes.cardHeader }
                  title={props.name}
                />
                <CardContent>
                    {
                        (props.temp === null ||
                            props.boilerState === "Unknown" ||
                            props.boilerState === "Stale")
                            ?
                                <Alert className={classes.alertbox} severity="warning">
                                This zone isn't currently operating.
                                If this problem persists, please check
                                sensor batteries and software.
                                </Alert>
                            : <></>
                      }
                    <div className={classes.container}>
                        <TemperatureDisplay temp={props.temp} reachin="current"/>
                        <TemperatureDisplay displaytype="target" temp={props.target} reachin={reachin_text}/>
                        <BoilerDisplay className={classes.boilerDisplay} mode={props.boilerState} />
                    </div>
                </CardContent>
                <Divider variant="fullWidth" />

                <Collapse in={Boolean(props.targetOverride)}>
                    <CardContent>
                        { props.targetOverride ? (
                            <Typography>
                                Override: {props.targetOverride.temp}&deg;C{' until '}
                                <OverrideEndTime timezone={props.timezone} until={props.targetOverride.until}/>
                            </Typography>
                          ) : (
                            <Typography>No override set</Typography>
                          ) }
                    </CardContent>
                    <Divider variant="fullWidth" />
                </Collapse>

                <Collapse in={expanded}>
                    <ConfigureOverride
                        zoneId={props.zoneId}
                        submitOverride={submitOverride}/>
                    <Divider variant="fullWidth" />
                </Collapse>

                <CardActions disableSpacing>
                    {
                        props.targetOverride
                        ? ( <></> )
                        : (
                            <Button color="primary" onClick={handleExpandClick}>
                                {expanded ? "Cancel" : "Override"}
                            </Button>
                        )
                    }
                    {
                        props.targetOverride
                        ? (
                            <Button color="primary" onClick={clearOverride}>
                                Cancel Override
                            </Button>
                        )
                        : ( <></> )
                    }
                </CardActions>
            </Card>
        </div>
);
}
