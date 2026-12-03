"""Readers for each data source. Each returns a raw table that sessions.py turns into the shared session table.

Columns: id, name, type, utc, clock (the recording device's UTC offset in hours, or NaN), h, elapsed_h, km, up, max_altitude,
lat, lon (start point, or NaN), outdoors, race, track (list of (lat, lon), thinned)
"""
