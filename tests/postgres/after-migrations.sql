do $$ begin
  if current_setting('yata.fixture', true) is distinct from 'isolated' then
    raise exception 'Test cluster required';
  end if;
  -- Test-only grants that would normally be inherited from the earlier schema.
grant execute on function public.create_booking_request(uuid,text,date,text,integer,text),
  public.register_instructor(text,text,text[],text[],text,text,integer,text,boolean,text),
  public.yata_save_my_instructor(uuid,jsonb,text) to authenticated;
end $$;
