@@ .. @@
 ALTER TABLE extractions ADD CONSTRAINT extractions_user_id_fkey 
   FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

-DO $$
-BEGIN
-  IF NOT EXISTS (
-    SELECT 1 FROM information_schema.table_constraints 
-    WHERE constraint_name = 'extractions_tender_id_fkey'
-  ) THEN
-    ALTER TABLE extractions ADD CONSTRAINT extractions_tender_id_fkey 
-      FOREIGN KEY (tender_id) REFERENCES tenders(id) ON DELETE CASCADE;
-  END IF;
-END $$;
-
 -- Add foreign key constraints for proposals table
 DO $$
 BEGIN